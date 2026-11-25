"""Marking a guest's quick check the way a class test is marked, then queuing their note."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from calm.json_types import JsonObject
from calm.learners.answers import ClassTestItem as GradedItem
from calm.learners.answers import (
    ExitAssessmentAnswer,
    ExitAssessmentItemResponse,
    grade_answers,
)
from calm.learners.building import LearnerStateService
from calm.learners.scoring import score_objective_diagnostic

from app.domains.self_study.application.errors import (
    BAD_ANSWERS,
    NOT_CHECKING,
    NOT_FOUND,
    SelfStudyError,
)
from app.domains.self_study.application.types import (
    ClassTestItem,
    OpenQuestion,
    SessionRecord,
    SessionView,
)
from app.domains.self_study.application.views import session_view
from app.domains.self_study.domain.rules import UNSURE, CheckKind, SelfMark, SessionStatus


class AnswerStore(Protocol):
    async def guest_session(self, guest_id: str, session_id: str) -> SessionRecord | None: ...

    async def class_test_items(self, item_ids: list[str]) -> list[ClassTestItem]: ...

    async def open_questions(self, item_ids: list[str]) -> list[OpenQuestion]: ...

    async def record_answers(
        self,
        *,
        session_id: str,
        results: JsonObject,
        bands: dict[str, str],
        correct: int,
        total: int,
        now: datetime,
    ) -> None: ...

    def queue_note(self, session_id: str) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


@dataclass(frozen=True)
class SubmitAnswersInput:
    guest_id: str
    session_id: str
    #: The option chosen for each question, by item id.
    answers: dict[str, str]
    now: datetime


@dataclass(frozen=True)
class MarkedCheck:
    results: JsonObject
    bands: dict[str, str]
    correct: int
    total: int


def _scored(responses: list[ExitAssessmentItemResponse]) -> MarkedCheck:
    """Objective scoring and bands exactly as a submitted class test gets them."""
    results: JsonObject = score_objective_diagnostic(responses).model_dump(mode="json")
    state = LearnerStateService().build(
        student_id="self-study", student_profile=None, diagnostic_results=results
    )
    return MarkedCheck(
        results=results,
        bands={item.lesson_objective_id: item.band for item in state.objective_states},
        correct=sum(1 for response in responses if response.is_correct),
        total=len(responses),
    )


def mark_quick_check(items: list[ClassTestItem], answers: dict[str, str]) -> MarkedCheck:
    """A choice quick check, marked against the class test's answer key."""
    return _scored(
        grade_answers(
            {
                item.item_id: GradedItem(
                    item_id=item.item_id,
                    lesson_objective_id=item.objective_id,
                    stem=item.stem,
                    options=item.options,
                    correct_option=item.correct_option,
                    option_misconceptions=item.option_misconceptions,
                )
                for item in items
            },
            [
                ExitAssessmentAnswer(item_id=item_id, selected_option=option)
                for item_id, option in answers.items()
            ],
        )
    )


def mark_self_marked(questions: list[OpenQuestion], marks: dict[str, str]) -> MarkedCheck:
    """Open classwork the learner marked against its model answer; unsure counts as not right."""
    return _scored(
        [
            ExitAssessmentItemResponse(
                lesson_objective_id=question.objective_id,
                item_id=question.item_id,
                is_correct=marks[question.item_id] == SelfMark.RIGHT,
                stem=question.text,
                correct_option=question.answer,
                chosen_option="not sure" if marks[question.item_id] == UNSURE else "not right",
            )
            for question in questions
            if question.item_id in marks
        ]
    )


class SubmitAnswers:
    def __init__(self, store: AnswerStore) -> None:
        self._store = store

    async def _mark(self, session: SessionRecord, answers: dict[str, str]) -> MarkedCheck:
        """Every question answered once, each with an answer its kind allows."""
        if set(answers) != set(session.item_ids):
            raise SelfStudyError(BAD_ANSWERS)
        if session.check_kind == CheckKind.SELF_MARKED:
            allowed = {SelfMark.RIGHT, SelfMark.WRONG, UNSURE}
            if any(mark not in allowed for mark in answers.values()):
                raise SelfStudyError(BAD_ANSWERS)
            return mark_self_marked(await self._store.open_questions(session.item_ids), answers)
        items = await self._store.class_test_items(session.item_ids)
        if any(answers[item.item_id] not in {*item.options, UNSURE} for item in items):
            raise SelfStudyError(BAD_ANSWERS)
        return mark_quick_check(items, answers)

    async def __call__(self, request: SubmitAnswersInput) -> SessionView:
        session = await self._store.guest_session(request.guest_id, request.session_id)
        if session is None:
            raise SelfStudyError(NOT_FOUND)
        if session.status != SessionStatus.CHECKING:
            raise SelfStudyError(NOT_CHECKING)
        marked = await self._mark(session, request.answers)
        await self._store.record_answers(
            session_id=session.session_id,
            results=marked.results,
            bands=marked.bands,
            correct=marked.correct,
            total=marked.total,
            now=request.now,
        )
        self._store.queue_note(session.session_id)
        await self._store.commit()
        updated = await self._store.guest_session(request.guest_id, request.session_id)
        if updated is None:
            raise SelfStudyError(NOT_FOUND)
        return session_view(updated, [])
