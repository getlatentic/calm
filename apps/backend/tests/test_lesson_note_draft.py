"""A lesson-note draft is written from the plan alone, stored pending, revised and approved."""

from __future__ import annotations

import asyncio

import dspy
import pytest
from sqlalchemy import text

from app.domains.artefact_revision.application.lesson_note_draft_executor import (
    LessonNoteDraftRevisionExecutor,
)
from app.domains.artefacts.core.application.service import ArtefactApplicationError
from app.domains.artefacts.core.domain.specification import ArtefactSpec
from app.domains.artefacts.core.domain.types import (
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from app.domains.artefacts.core.infrastructure.wiring import build_lifecycle_manager
from app.domains.artefacts.materials import MATERIALS
from app.domains.artefacts.types.lesson_note_draft.application.draft import (
    DraftLessonNote,
    NoteLesson,
    NoteStepInput,
    note_inputs,
)
from app.domains.artefacts.types.lesson_note_draft.application.service import (
    LessonNoteDraftService,
)
from app.domains.artefacts.types.lesson_note_draft.domain.note import (
    NoteStep,
    NoteStepDraft,
    WorkedExample,
)
from app.domains.artefacts.types.lesson_note_draft.domain.specification import LESSON_NOTE_DRAFT
from app.domains.artefacts.types.lesson_note_draft.infrastructure.dspy.write_note_step import (
    WriteNoteStep,
)
from app.domains.artefacts.types.lesson_note_draft.infrastructure.repository import (
    SqlAlchemyLessonNoteDrafts,
)
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.shared.session_plan_view import SessionPlanView

TEACHERS_NOTE = "Her own words: BODMAS means brackets first."
SESSION_PLAN = {
    "subject": "Mathematics",
    "grade": "JSS1",
    "topic": "Order of operations",
    "lesson_plan_objectives": [
        {"lesson_objective_id": "lop01", "objective_text": "Evaluate expressions with brackets"},
        {"lesson_objective_id": "lop02", "objective_text": "Multiply before adding"},
    ],
    "steps": [
        {
            "step_id": "s1",
            "step_kind": "core",
            "lesson_objective_id": "lop01",
            "title": "Brackets",
            "content": "Work inside brackets first.",
            "note": TEACHERS_NOTE,
        },
        {
            "step_id": "s2",
            "step_kind": "core",
            "lesson_objective_id": "lop02",
            "title": "Multiplication",
            "content": "Multiply before adding.",
        },
    ],
}


def _part(title: str) -> NoteStepDraft:
    return NoteStepDraft(
        title=title,
        teaching_points=[f"explain {title}"],
        worked_examples=[WorkedExample(problem="2 + 3 × 4", solution="3 × 4 = 12; 2 + 12 = 14")],
        board_summary=f"{title} summary",
    )


class _Writer:
    def __init__(self) -> None:
        self.calls: list[tuple[ArtefactSpec, NoteStepInput]] = []

    async def write(
        self, *, brief: ArtefactSpec, lesson: NoteLesson, step: NoteStepInput
    ) -> NoteStepDraft:
        self.calls.append((brief, step))
        return _part(step.title)


class _Reviser:
    async def revise(
        self,
        *,
        brief: ArtefactSpec,
        current_parts: list[NoteStep],
        highlighted_part: str,
        instruction: str,
    ) -> tuple[list[NoteStepDraft], str]:
        revised = [
            NoteStepDraft(**p.model_dump(include=set(NoteStepDraft.model_fields)))
            for p in current_parts
        ]
        revised[0] = revised[0].model_copy(update={"board_summary": instruction})
        return revised, "Changed the first board summary."


def test_the_draft_is_a_registered_class_level_kind() -> None:
    assert MATERIALS.specification(ArtefactType.LESSON_NOTE_DRAFT) is LESSON_NOTE_DRAFT
    assert LESSON_NOTE_DRAFT.levels == frozenset({ArtefactScope.CLASS_LEVEL})


def test_the_writer_is_given_plan_fields_and_never_the_teachers_note() -> None:
    _, steps = note_inputs(SessionPlanView.model_validate(SESSION_PLAN))

    assert [step.step_id for step in steps] == ["s1", "s2"]
    assert steps[0].objective_text == "Evaluate expressions with brackets"
    assert all(TEACHERS_NOTE not in step.model_dump_json() for step in steps)


def test_one_part_per_step_is_written_against_the_registered_brief() -> None:
    writer = _Writer()
    draft = asyncio.run(
        DraftLessonNote(writer).draft(
            plan=SessionPlanView.model_validate(SESSION_PLAN), plan_version_id="LPV-N1"
        )
    )

    expected = LESSON_NOTE_DRAFT.brief("a junior secondary student aged about 11-13")
    assert [brief for brief, _ in writer.calls] == [expected, expected]
    assert [(s.step_id, s.lesson_objective_id, s.title) for s in draft.steps] == [
        ("s1", "lop01", "Brackets"),
        ("s2", "lop02", "Multiplication"),
    ]


def test_the_rendered_writer_prompt_carries_every_requirement() -> None:
    lesson, steps = note_inputs(SessionPlanView.model_validate(SESSION_PLAN))
    messages = dspy.ChatAdapter().format(
        dspy.ChainOfThought(WriteNoteStep).predict.signature,
        demos=[],
        inputs={
            "artefact_spec": LESSON_NOTE_DRAFT.brief("a junior secondary student"),
            "lesson": lesson,
            "step": steps[0],
        },
    )
    user = messages[-1]["content"]

    for requirement in LESSON_NOTE_DRAFT.requirements:
        assert requirement in user
    assert TEACHERS_NOTE not in user


async def _seed_plan(db, version_id: str) -> None:  # type: ignore[no-untyped-def]
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    db.add(
        PlanVersion(
            version_id=version_id,
            plan_id=f"P-{version_id}",
            source_type="experiment_manual",
            session_plan=SESSION_PLAN,
            status=PlanVersionStatus.DRAFT,
        )
    )
    await db.flush()


@pytest.mark.asyncio
async def test_a_draft_is_stored_pending_revised_in_place_and_approved(db) -> None:
    await _seed_plan(db, "LPV-N2")
    drafts = SqlAlchemyLessonNoteDrafts()
    service = LessonNoteDraftService(drafts, DraftLessonNote(_Writer()))

    created = await service.create(db=db, plan_version_id="LPV-N2")
    draft_id = created.artefact_id
    assert created.artefact_type == "lesson_note_draft"
    assert created.review_status == ArtefactReviewStatus.PENDING
    assert (
        await service.latest(db=db, plan_version_id="LPV-N2")
    ).artefact_id == created.artefact_id

    executor = LessonNoteDraftRevisionExecutor(drafts, _Reviser())
    outcome = await executor.revise(
        db=db,
        subject_id=draft_id,
        thread_id="T-1",
        instruction="Put the rule in a box.",
        highlight=None,
        conversation_summary="",
    )
    await db.commit()
    revised = await drafts.get(db, draft_id)
    assert outcome.change_summary == "Changed the first board summary."
    assert revised.version == 2
    assert revised.manifest["steps"][0]["board_summary"] == "Put the rule in a box."
    assert revised.manifest["steps"][0]["step_id"] == "s1"

    manager = build_lifecycle_manager()
    approved = await manager.approve_artefact(
        db=db, artefact_id=draft_id, reviewed_by="Teacher", expected_version=2
    )
    assert approved.review_status == ArtefactReviewStatus.APPROVED
    # An approval of the text as it stood before the last change is refused. Last,
    # because the refusal rolls the session back.
    with pytest.raises(ArtefactApplicationError) as stale:
        await manager.approve_artefact(
            db=db, artefact_id=draft_id, reviewed_by="Teacher", expected_version=2
        )
    assert stale.value.status_code == 409


@pytest.mark.asyncio
async def test_the_executor_refuses_an_artefact_of_another_kind(db) -> None:
    executor = LessonNoteDraftRevisionExecutor(SqlAlchemyLessonNoteDrafts(), _Reviser())

    assert await executor.current_artefact(db=db, subject_id="ART-NOT-A-DRAFT") == (None, None)
    with pytest.raises(LookupError):
        await executor.revise(
            db=db,
            subject_id="ART-NOT-A-DRAFT",
            thread_id="T-2",
            instruction="x",
            highlight=None,
            conversation_summary="",
        )


def test_the_draft_routes_are_mounted() -> None:
    from fastapi.routing import APIRoute

    from app.main import app

    paths = {route.path for route in app.routes if isinstance(route, APIRoute)}
    assert "/artefacts/lesson-note-drafts" in paths
    assert "/artefacts/lesson-note-drafts/{artefact_id}/approve" in paths


@pytest.mark.asyncio
async def test_the_pack_executor_does_not_read_a_draft_as_a_pack(db) -> None:
    from app.domains.artefact_revision.application.review_pack_executor import (
        ReviewPackRevisionExecutor,
    )
    from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository

    await _seed_plan(db, "LPV-N3")
    drafts = SqlAlchemyLessonNoteDrafts()
    created = await LessonNoteDraftService(drafts, DraftLessonNote(_Writer())).create(
        db=db, plan_version_id="LPV-N3"
    )
    pack_executor = ReviewPackRevisionExecutor(ArtefactRepository(), reviser=object())  # type: ignore[arg-type]

    assert await pack_executor.current_artefact(db=db, subject_id=created.artefact_id) == (
        None,
        None,
    )
