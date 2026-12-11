"""Save a finished class-test draft as the lesson's class test: the rows grading reads."""

from __future__ import annotations

import json

from calm.drafts.draft import Draft, DraftError
from calm.engine.drafting.held_checks import held_checks_record
from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.specification.specification import (
    ContentSpecification,
    specification_ref,
)
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.retry import run_with_deadlock_retry
from app.domains.assessments.application.diagnostic_service import (
    SUBTOPIC_SQL,
    ClassTestMaterialRecords,
)
from app.domains.assessments.application.exit_ticket_payload import exit_ticket_payload
from app.domains.assessments.models.student_item_response import StudentItemResponse
from app.domains.content_engine.infrastructure.class_test_items import item_of, questions_of
from app.domains.content_engine.infrastructure.class_test_reading import SECOND_READING_TOOL
from app.domains.curriculum.models.exit_tickets import ExitTicketItem

HELD_CHECKS = ("question_shape", "distinct_stems", "scale_reached")
SECOND_READING = "second_reading"


def _held(spec: ContentSpecification) -> tuple[str, ...]:
    """The reviews the draft held: the app's own, and a second reading the plugin lists."""
    listed = any(SECOND_READING_TOOL in ref.checks for ref in spec.mcp)
    return (*HELD_CHECKS, SECOND_READING) if listed else HELD_CHECKS


async def _answered(db: AsyncSession, plan_version_id: str) -> bool:
    """Whether any learner has answered a question of the lesson's class test."""
    answered = await db.scalar(
        select(StudentItemResponse.id)
        .join(ExitTicketItem, ExitTicketItem.id == StudentItemResponse.item_id)
        .where(ExitTicketItem.plan_version_id == plan_version_id)
        .limit(1)
    )
    return answered is not None


class ClassTestDestination:
    """The questions are stored as the pipeline stores them, so grading reads them unchanged."""

    def __init__(self, db: AsyncSession, materials: ClassTestMaterialRecords) -> None:
        self._db = db
        self._materials = materials

    async def preview(self, draft: Draft) -> JsonObject:
        return {"content_type": draft.type, "sections": draft.sections()}

    async def save(self, draft: Draft, spec: ContentSpecification, generator: JsonObject) -> str:
        plan_version_id = draft.plan_version_id
        if plan_version_id is None:
            raise DraftError("a class test is made from a plan version")
        row = (await self._db.execute(SUBTOPIC_SQL, {"version_id": plan_version_id})).first()
        if row is None or not row[0]:
            raise DraftError("the plan version has no subtopic")
        raw = json.loads(row[1]) if isinstance(row[1], str) else row[1]
        plan = SessionPlanView.model_validate(raw)
        payloads = await self._payloads(draft, plan_version_id, str(row[0]), plan)
        refs: JsonObject = {
            **specification_ref(spec),
            "origin": "generated",
            "generator": generator,
            "engine": {"draft_id": draft.draft_id},
            "review": held_checks_record(_held(spec)),
        }

        async def persist() -> str:
            if await _answered(self._db, plan_version_id):
                raise DraftError(
                    "learners have answered this class test, so its questions cannot be replaced"
                )
            await self._db.execute(
                delete(ExitTicketItem).where(ExitTicketItem.plan_version_id == plan_version_id)
            )
            self._db.add_all([ExitTicketItem(**payload) for payload in payloads])
            record = await self._materials.ensure(
                self._db,
                plan_version_id=plan_version_id,
                source="generated",
                based_on=draft.based_on,
                chat_id=draft.made_in,
                parts=dict(draft.parts),
            )
            record.artefact_refs = {**(record.artefact_refs or {}), **refs}
            await self._db.commit()
            return str(record.artefact_id)

        return await run_with_deadlock_retry(self._db, persist)

    async def _payloads(
        self,
        draft: Draft,
        plan_version_id: str,
        subtopic_id: str,
        plan: SessionPlanView,
    ) -> list[dict[str, object]]:
        payloads: list[dict[str, object]] = []
        for unit, part in draft.written():
            for question in questions_of(part):
                item = item_of(question)
                payloads.append(
                    exit_ticket_payload(
                        item,
                        subtopic_id=subtopic_id,
                        plan_version_id=plan_version_id,
                        lesson_objective_id=unit.unit_id,
                    )
                )
        return payloads
