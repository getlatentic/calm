"""Investigation orchestration: a study scoping a workspace + multiple lessons.

An investigation groups the per-lesson experiments so a researcher can manage the
whole corpus (e.g. the 12-lesson run) as one study. It reuses the experiment
service's workspace/lesson resolution and keys experiments on (workspace,
plan_version) — so each scoped lesson resolves to "needs a plan", "plan ready"
(approved version, no experiment yet) or "experiment ready".
"""

from __future__ import annotations

import uuid

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain.types import InvestigationStatus
from app.domains.experiments.infrastructure.models import Investigation
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now


class InvestigationLessonsResult(BaseModel):
    """The scoped-lessons rollup returned by the investigation resolver."""

    lessons: list[JsonObject]
    lesson_count: int
    experiment_count: int


class InvestigationApplicationService:
    """Create + resolve investigations on top of the experiment machinery."""

    def __init__(
        self,
        repository: ExperimentRepositoryPort | None = None,
    ) -> None:
        self.repository: ExperimentRepositoryPort = repository or ExperimentRepository()

    async def create_investigation(
        self,
        *,
        db: AsyncSession,
        teacher_workspace_id: uuid.UUID,
        title: str,
        lesson_period_ids: list[uuid.UUID],
    ) -> Investigation:
        workspace = await self.repository.get_workspace(db, teacher_workspace_id)
        if workspace is None:
            raise ExperimentApplicationError(404, "workspace_not_found")
        sequence = await self.repository.next_investigation_code_sequence(db)
        investigation = Investigation(
            investigation_id=new_public_id(PublicIdPrefix.INVESTIGATION),
            investigation_code=f"INV-{sequence:04d}",
            title=title.strip() or f"Investigation {sequence:04d}",
            teacher_workspace_id=teacher_workspace_id,
            status=InvestigationStatus.ACTIVE,
            created_at=utc_now(),
        )
        investigation = await self.repository.save_investigation(db, investigation)
        if lesson_period_ids:
            await self.repository.replace_investigation_lessons(
                db,
                investigation_db_id=investigation.id,
                lesson_period_ids=lesson_period_ids,
            )
        return investigation

    async def get_investigation(self, *, db: AsyncSession, investigation_id: str) -> Investigation:
        investigation = await self.repository.get_investigation(db, investigation_id)
        if investigation is None:
            raise ExperimentApplicationError(404, "investigation_not_found")
        return investigation

    async def list_investigations(
        self, *, db: AsyncSession, teacher_workspace_id: uuid.UUID | None
    ) -> list[tuple[Investigation, int]]:
        investigations = await self.repository.list_investigations(
            db, teacher_workspace_id=teacher_workspace_id
        )
        out: list[tuple[Investigation, int]] = []
        for investigation in investigations:
            lessons = await self.repository.list_investigation_lessons(db, investigation.id)
            out.append((investigation, len(lessons)))
        return out

    async def update_investigation_lessons(
        self,
        *,
        db: AsyncSession,
        investigation_id: str,
        lesson_period_ids: list[uuid.UUID],
    ) -> Investigation:
        investigation = await self.get_investigation(db=db, investigation_id=investigation_id)
        await self.repository.replace_investigation_lessons(
            db,
            investigation_db_id=investigation.id,
            lesson_period_ids=lesson_period_ids,
        )
        return investigation

    async def end_investigation(
        self, *, db: AsyncSession, investigation_id: str, ended_by: str | None
    ) -> Investigation:
        investigation = await self.get_investigation(db=db, investigation_id=investigation_id)
        investigation.status = InvestigationStatus.ENDED
        investigation.ended_at = utc_now()
        investigation.ended_by = ended_by
        return await self.repository.save_investigation(db, investigation)

    async def build_detail(self, *, db: AsyncSession, investigation: Investigation) -> JsonObject:
        """Resolve each scoped lesson to its plan/experiment state for the detail view."""
        candidates = await ExperimentContextApplicationService(
            self.repository
        ).list_workspace_lessons(db=db, workspace_id=investigation.teacher_workspace_id)
        by_id = {candidate.lesson_period.id: candidate for candidate in candidates}
        scoped = await self.repository.list_investigation_lessons(db, investigation.id)

        lessons: list[JsonObject] = []
        experiment_count = 0
        for scoped_lesson in scoped:
            candidate = by_id.get(scoped_lesson.lesson_period_id)
            if candidate is None:
                lessons.append(
                    {
                        "lesson_period_id": str(scoped_lesson.lesson_period_id),
                        "lesson_title": "(lesson unavailable)",
                        "status": "missing",
                        "approved_version_count": 0,
                    }
                )
                continue
            lesson_period = candidate.lesson_period
            approved = candidate.approved_versions
            latest_version_id = approved[0][0].version_id if approved else None
            # Experiment existence keys on the LESSON now (the experiment owns its
            # own plan), not the production approved version.
            experiment = await self.repository.get_experiment_for_workspace_lesson(
                db,
                teacher_workspace_id=investigation.teacher_workspace_id,
                lesson_period_id=lesson_period.id,
            )
            is_sandbox = bool(getattr(experiment, "is_sandbox", False))
            # Sandbox experiments are throwaway — they never count toward the
            # investigation's real experiment tally (but still surface, badged).
            if experiment is not None and not is_sandbox:
                experiment_count += 1
            # The production plan is no longer a precondition — an experiment can be
            # created against the lesson at any time.
            status = "experiment_ready" if experiment is not None else "no_experiment"
            lessons.append(
                {
                    "lesson_period_id": str(lesson_period.id),
                    "lesson_title": lesson_period.title
                    or (lesson_period.subtopic.title if lesson_period.subtopic else "Lesson"),
                    "lesson_subtitle": (
                        lesson_period.subtopic.title if lesson_period.subtopic else None
                    ),
                    "week_number": (
                        lesson_period.scheme_of_work.week_number
                        if lesson_period.scheme_of_work
                        else None
                    ),
                    "period_number": lesson_period.period_number,
                    "approved_version_count": len(approved),
                    "latest_approved_version_id": latest_version_id,
                    "experiment_id": experiment.experiment_id if experiment is not None else None,
                    "experiment_is_sandbox": is_sandbox,
                    "status": status,
                }
            )

        return InvestigationLessonsResult(
            lessons=lessons,
            lesson_count=len(scoped),
            experiment_count=experiment_count,
        ).model_dump(mode="json")
