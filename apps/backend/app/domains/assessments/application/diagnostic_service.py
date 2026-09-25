"""Generate + persist the objective-indexed MCQ diagnostic for a lesson."""

from __future__ import annotations

import json
import logging
from typing import Protocol

from pydantic import ValidationError
from sqlalchemy import delete, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.retry import run_with_deadlock_retry
from app.domains.artefacts.core.application.specifications import ContentSpecifications
from app.domains.artefacts.core.domain.specification import ArtefactSpec, ContentSpecification
from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.specifications.seed import seed_specification
from app.domains.assessments.application.diagnostic_generator import (
    DiagnosticItemGenerator,
    DiagnosticMCQItem,
)
from app.domains.assessments.domain.item_checks import is_sound
from app.domains.assessments.domain.option_order import placed
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.replay.application.recorder import replay_context
from app.shared.readers import reader_for
from app.shared.session_plan_view import LessonPlanObjectiveView, SessionPlanView

logger = logging.getLogger(__name__)

#: How many draws an objective gets to yield enough gradable items.
_DRAWS = 3

_SUBTOPIC_SQL = text(
    """
    select lp.subtopic_id as subtopic_id,
           pv.session_plan as session_plan
    from plan_versions pv
    join lesson_plans lpn on lpn.plan_id = pv.plan_id
    join lesson_periods lp on lp.id = lpn.lesson_period_id
    where pv.version_id = :version_id
    """
)


class ClassTestMaterialRecords(Protocol):
    """Keeps the class test's material record in step with its questions."""

    async def ensure(self, db: AsyncSession, *, plan_version_id: str, source: str) -> object: ...


class DiagnosticGenerationError(Exception):
    """Raised when a diagnostic cannot be generated for a plan version."""


class DiagnosticGenerationService:
    def __init__(
        self,
        generator: DiagnosticItemGenerator | None = None,
        specifications: ContentSpecifications | None = None,
        materials: ClassTestMaterialRecords | None = None,
    ) -> None:
        self.specifications = specifications
        self.materials = materials
        self.generator = generator or DiagnosticItemGenerator()

    async def generate_for_plan(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        item_count: int = 2,
    ) -> int:
        """Generate item_count MCQ items per lesson objective and persist them.

        Idempotent per plan version: existing items for the plan are replaced.
        Returns the number of items written.

        Concurrency: the MCQ generation (slow per-objective LLM calls) runs with
        NO write transaction open; only then does a single short transaction
        replace the prior items and insert the new ones. Holding the DELETE's
        index locks across the LLM calls is what deadlocked concurrent generates
        (MySQL 1213); the short transaction + ``run_with_deadlock_retry`` closes
        that window. Deleting only after generation succeeds also means a failed
        generation leaves the previous diagnostic intact.
        """
        row = (await db.execute(_SUBTOPIC_SQL, {"version_id": plan_version_id})).first()
        if row is None:
            raise DiagnosticGenerationError("plan_version_not_found")
        subtopic_id, raw_session_plan = row[0], row[1]
        if not subtopic_id:
            raise DiagnosticGenerationError("subtopic_not_resolved")
        if isinstance(raw_session_plan, str):
            raw_session_plan = json.loads(raw_session_plan)
        try:
            session_plan = SessionPlanView.model_validate(raw_session_plan)
        except ValidationError as exc:
            raise DiagnosticGenerationError("session_plan_invalid") from exc

        subject = session_plan.subject or "Mathematics"
        grade = session_plan.grade or "JSS1"
        topic = session_plan.topic or session_plan.subtopic or ""
        objectives = [obj for obj in session_plan.lesson_plan_objectives if obj.lesson_objective_id]
        if not objectives:
            raise DiagnosticGenerationError("no_objectives")

        # 1) Generate every item in memory — no write transaction is held, so the
        #    slow LLM calls cannot block (or deadlock against) a concurrent generate.
        with replay_context(
            kind="diagnostic",
            correlation_id=plan_version_id,
            plan_version_id=plan_version_id,
            subtopic_id=subtopic_id,
        ):
            item_payloads = await self._build_item_payloads(
                specification=await self._specification(db),
                objectives=objectives,
                subtopic_id=subtopic_id,
                plan_version_id=plan_version_id,
                subject=subject,
                grade=grade,
                topic=topic,
                item_count=item_count,
            )

        # 2) Replace prior items + insert new ones in ONE short transaction,
        #    retried if a concurrent generate trips an InnoDB lock conflict.
        async def _persist() -> int:
            await db.execute(
                delete(ExitTicketItem).where(ExitTicketItem.plan_version_id == plan_version_id)
            )
            db.add_all([ExitTicketItem(**payload) for payload in item_payloads])
            if self.materials is not None:
                await self.materials.ensure(db, plan_version_id=plan_version_id, source="generated")
            await db.commit()
            return len(item_payloads)

        return await run_with_deadlock_retry(db, _persist)

    async def _specification(self, db: AsyncSession) -> ContentSpecification:
        """The class test's current stored specification; the seed when none is wired."""
        if self.specifications is None:
            return seed_specification(ArtefactType.DIAGNOSTIC)
        return await self.specifications.current(db, ArtefactType.DIAGNOSTIC)

    async def _sound_items(
        self,
        *,
        brief: ArtefactSpec,
        objective_text: str,
        subject: str,
        grade: str,
        topic: str,
        item_count: int,
    ) -> list[DiagnosticMCQItem]:
        """An objective's gradable items, drawing afresh while a draw leaves too few."""
        kept: dict[str, DiagnosticMCQItem] = {}
        for draw in range(_DRAWS):
            items = await self.generator.generate(
                brief=brief,
                objective_text=objective_text,
                subject=subject,
                grade=grade,
                topic=topic,
                item_count=item_count,
                draw=draw,
            )
            for item in items:
                if is_sound(item.options, item.correct_option):
                    kept.setdefault(item.stem.strip(), item)
            if len(kept) >= item_count:
                break
        return list(kept.values())

    async def _build_item_payloads(
        self,
        *,
        specification: ContentSpecification,
        objectives: list[LessonPlanObjectiveView],
        subtopic_id: str,
        plan_version_id: str,
        subject: str,
        grade: str,
        topic: str,
        item_count: int,
    ) -> list[dict[str, object]]:
        """Generate the MCQ items (LLM) and return them as insert payloads.

        Pure generation — no DB writes — so the caller can run it outside any
        write transaction and persist the result in one short, lock-safe commit.
        """
        brief = specification.brief(reader_for(grade))
        payloads: list[dict[str, object]] = []
        for objective in objectives:
            with replay_context(lesson_objective_id=objective.lesson_objective_id):
                items = await self._sound_items(
                    brief=brief,
                    objective_text=objective.objective_text or "",
                    subject=subject,
                    grade=grade,
                    topic=topic,
                    item_count=item_count,
                )
            if not items:
                raise DiagnosticGenerationError("objective_has_no_gradable_items")
            for item in items:
                distractors = {
                    key: code
                    for key, code in item.distractor_misconceptions.items()
                    if key in item.options and key != item.correct_option
                }
                options = placed(item.options, item.correct_option, distractors, stem=item.stem)
                payloads.append(
                    {
                        "subtopic_id": subtopic_id,
                        "plan_version_id": plan_version_id,
                        "lesson_objective_id": objective.lesson_objective_id,
                        "stem": item.stem,
                        "correct_option": options.correct_option,
                        "options": options.options,
                        "option_misconceptions": options.misconceptions or None,
                        "difficulty": item.difficulty,
                    }
                )
        return payloads
