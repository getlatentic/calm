"""Save a finished class-test draft as the lesson's class test: the rows grading reads."""

from __future__ import annotations

import json
import re

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.retry import run_with_deadlock_retry
from app.domains.artefacts.core.domain.specification import (
    ContentSpecification,
    specification_ref,
)
from app.domains.assessments.application.diagnostic_generator import DiagnosticMCQItem
from app.domains.assessments.application.diagnostic_service import (
    SUBTOPIC_SQL,
    ApprovedLessonNotes,
    ClassTestMaterialRecords,
)
from app.domains.assessments.application.exit_ticket_payload import exit_ticket_payload
from app.domains.assessments.application.item_reader import ItemReader
from app.domains.assessments.domain.item_checks import is_sound, says_what_it_asks
from app.domains.assessments.domain.item_level import reaches_scale
from app.domains.content_engine.application.held_checks import held_checks_record
from app.domains.content_engine.domain.draft import Draft, DraftError
from app.domains.content_engine.infrastructure.class_test_reading import (
    Question,
    SecondReading,
    plan_of,
)
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView

_LETTERS = ("A", "B", "C", "D")
HELD_CHECKS = ("question_shape", "distinct_stems", "scale_reached")
SECOND_READING = "second_reading"
_CODE = re.compile(r"^[a-z][a-z0-9]*(_[a-z0-9]+)*$")


def _questions(part: JsonObject) -> list[JsonObject]:
    questions = part.get("questions")
    return [q for q in questions if isinstance(q, dict)] if isinstance(questions, list) else []


def _item(question: JsonObject) -> DiagnosticMCQItem:
    """The question as the pipeline writes an item: lettered options, a key, codes."""
    given = question.get("options")
    options = (
        {letter: str(given.get(letter.lower(), "")) for letter in _LETTERS}
        if isinstance(given, dict)
        else {}
    )
    codes: dict[str, str] = {}
    distractors = question.get("distractors")
    for entry in distractors if isinstance(distractors, list) else []:
        if isinstance(entry, dict):
            codes[str(entry.get("option"))] = str(entry.get("misconception_code", "")).strip()
    return DiagnosticMCQItem(
        stem=str(question.get("stem", "")).strip(),
        options=options,
        correct_option=str(question.get("correct_option", "")).strip(),
        distractor_misconceptions=codes,
        difficulty=question.get("difficulty"),  # type: ignore[arg-type]
    )


def _problems(where: str, item: DiagnosticMCQItem) -> list[str]:
    wrong = [letter for letter in _LETTERS if letter != item.correct_option]
    found: list[str] = []
    if not is_sound(item.options, item.correct_option):
        found.append(f"{where}: the options must differ and the correct option must be one of A-D")
    if not says_what_it_asks(item.stem, item.options):
        found.append(f"{where}: print the numbers the question is about in the stem")
    if sorted(item.distractor_misconceptions) != wrong:
        found.append(
            f"{where}: give a misconception code for each wrong option: {', '.join(wrong)}"
        )
    found += [
        f"{where}: the misconception code {code!r} for {letter} is snake_case"
        for letter, code in item.distractor_misconceptions.items()
        if not _CODE.match(code)
    ]
    return found


class ClassTestDestination:
    """The questions are stored as the pipeline stores them, so grading reads them unchanged."""

    def __init__(
        self,
        materials: ClassTestMaterialRecords,
        lesson_notes: ApprovedLessonNotes,
        reader: ItemReader | None = None,
    ) -> None:
        self._materials = materials
        self._reading = SecondReading(reader, lesson_notes) if reader is not None else None

    async def issues(self, db: AsyncSession, draft: Draft) -> list[str]:
        """What stops the draft being saved: the shape of each question, then a second reading.

        A second reader answers each well-formed question without its key. The agent is told
        of a doubtful key here, while it can still rewrite the question, rather than at submit.
        """
        found: list[str] = []
        readable: list[Question] = []
        for unit, part in draft.written():
            questions = _questions(part)
            for number, question in enumerate(questions, start=1):
                where = f"{unit.unit_id} question {number}"
                item = _item(question)
                problems = _problems(where, item)
                found += problems
                if not problems:
                    readable.append(Question(where, unit.unit_id, item))
            stems = [str(q.get("stem", "")).strip() for q in questions]
            if len(set(stems)) != len(stems):
                found.append(f"{unit.unit_id}: two questions have the same stem")
        found += await self._scale_problems(db, draft)
        if self._reading is not None and draft.plan_version_id is not None and readable:
            found += await self._reading.problems(db, draft.plan_version_id, readable)
        return found

    async def _scale_problems(self, db: AsyncSession, draft: Draft) -> list[str]:
        """An objective that names a size, such as billions, is tested at that size."""
        if draft.plan_version_id is None:
            return []
        plan = await plan_of(db, draft.plan_version_id)
        if plan is None:
            return []
        objectives = {
            o.lesson_objective_id: o.objective_text or "" for o in plan.lesson_plan_objectives
        }
        found: list[str] = []
        for unit, part in draft.written():
            items = [(item.stem, item.options) for item in map(_item, _questions(part))]
            if items and not reaches_scale(objectives.get(unit.unit_id, ""), items):
                found.append(
                    f"{unit.unit_id}: the objective names numbers as large as "
                    f"{objectives[unit.unit_id]!r}: use that size in at least one question"
                )
        return found

    def preview(self, draft: Draft) -> JsonObject:
        return {"content_type": draft.type, "sections": draft.sections()}

    async def save(
        self, db: AsyncSession, draft: Draft, spec: ContentSpecification, generator: JsonObject
    ) -> str:
        plan_version_id = draft.plan_version_id
        if plan_version_id is None:
            raise DraftError("a class test is made from a plan version")
        if draft.saved_as is not None:
            raise DraftError("a class test is revised in its chat, not drafted again")
        if problems := await self.issues(db, draft):
            raise DraftError("the class test cannot be saved yet: " + "; ".join(problems))
        row = (await db.execute(SUBTOPIC_SQL, {"version_id": plan_version_id})).first()
        if row is None or not row[0]:
            raise DraftError("the plan version has no subtopic")
        raw = json.loads(row[1]) if isinstance(row[1], str) else row[1]
        plan = SessionPlanView.model_validate(raw)
        payloads = await self._payloads(db, draft, plan_version_id, str(row[0]), plan)
        refs: JsonObject = {
            **specification_ref(spec),
            "origin": "generated",
            "generator": generator,
            "engine": {"draft_id": draft.draft_id},
            "review": held_checks_record(
                (*HELD_CHECKS, SECOND_READING) if self._reading is not None else HELD_CHECKS
            ),
        }

        async def persist() -> str:
            await db.execute(
                delete(ExitTicketItem).where(ExitTicketItem.plan_version_id == plan_version_id)
            )
            db.add_all([ExitTicketItem(**payload) for payload in payloads])
            record = await self._materials.ensure(
                db, plan_version_id=plan_version_id, source="generated"
            )
            record.artefact_refs = {**(record.artefact_refs or {}), **refs}  # type: ignore[attr-defined]
            await db.commit()
            return str(record.artefact_id)  # type: ignore[attr-defined]

        return await run_with_deadlock_retry(db, persist)

    async def _payloads(
        self,
        db: AsyncSession,
        draft: Draft,
        plan_version_id: str,
        subtopic_id: str,
        plan: SessionPlanView,
    ) -> list[dict[str, object]]:
        payloads: list[dict[str, object]] = []
        for unit, part in draft.written():
            for question in _questions(part):
                item = _item(question)
                payloads.append(
                    exit_ticket_payload(
                        item,
                        subtopic_id=subtopic_id,
                        plan_version_id=plan_version_id,
                        lesson_objective_id=unit.unit_id,
                    )
                )
        return payloads
