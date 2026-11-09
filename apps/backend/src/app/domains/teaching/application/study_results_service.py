"""The evaluation's class results on a lesson: read them, and bring a study lesson's in."""

from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.teaching.application.sequence_service import TeachingSequenceApplicationError
from app.domains.teaching.domain.study_results import learner_results
from app.domains.teaching.infrastructure.study_results_repository import StudyResultsRepository
from app.domains.teaching.schemas import (
    StudyLearnerResultResponse,
    StudyObjectiveResultResponse,
    StudyResultsResponse,
    StudySourceResponse,
)


class StudyResultsService:
    def __init__(self, repository: StudyResultsRepository | None = None) -> None:
        self._repository = repository or StudyResultsRepository()

    async def sources(self, db: AsyncSession) -> list[StudySourceResponse]:
        return [
            StudySourceResponse(
                plan_version_id=source.plan_version_id,
                lesson_title=source.lesson_title,
                learners=source.learners,
            )
            for source in await self._repository.sources(db)
        ]

    async def results(
        self, db: AsyncSession, workspace_id: uuid.UUID, lesson_period_id: uuid.UUID
    ) -> StudyResultsResponse:
        """The results imported onto the lesson, each learner placed by their weakest objective."""
        await self._in_workspace(db, workspace_id, lesson_period_id)
        version = await self._repository.version_with_results(db, lesson_period_id)
        if version is None:
            return StudyResultsResponse(imported=False, learners=[])
        texts = await self._repository.objective_texts(db, version)
        scripts = await self._repository.scripts(db, version)
        return StudyResultsResponse(
            imported=True,
            learners=[
                StudyLearnerResultResponse(
                    student_id=found.student_id,
                    full_name=found.full_name,
                    teacher_total=found.teacher_total,
                    band=found.band,
                    correct=found.correct,
                    out_of=found.out_of,
                    objectives=[
                        StudyObjectiveResultResponse(
                            lesson_objective_id=o.lesson_objective_id,
                            objective_text=texts.get(o.lesson_objective_id, o.lesson_objective_id),
                            band=o.band,
                            correct=o.correct,
                            out_of=o.out_of,
                            misconceptions=o.misconceptions,
                        )
                        for o in found.objectives
                    ],
                )
                for found in learner_results(scripts)
            ],
        )

    async def import_results(
        self,
        db: AsyncSession,
        workspace_id: uuid.UUID,
        lesson_period_id: uuid.UUID,
        from_plan_version_id: str,
    ) -> StudyResultsResponse:
        """Copy a study lesson's marked classwork onto this lesson's approved plan.

        The plan must be approved, have no results yet, and have every objective the classwork
        was marked against.
        """
        await self._in_workspace(db, workspace_id, lesson_period_id)
        target = await self._repository.approved_version_of(db, lesson_period_id)
        if target is None:
            raise TeachingSequenceApplicationError(409, "approve_the_plan_first")
        if await self._repository.has_scripts(db, target):
            raise TeachingSequenceApplicationError(409, "class_results_already_imported")
        if not await self._repository.has_scripts(db, from_plan_version_id):
            raise TeachingSequenceApplicationError(404, "study_results_not_found")
        marked = await self._repository.question_objectives(db, from_plan_version_id)
        missing = sorted(marked - await self._repository.objective_ids(db, target))
        if missing:
            raise TeachingSequenceApplicationError(
                422, f"the_plan_lacks_the_objectives:{','.join(missing)}"
            )
        await self._repository.copy(db, from_plan_version_id, target)
        await db.commit()
        return await self.results(db, workspace_id, lesson_period_id)

    async def _in_workspace(
        self, db: AsyncSession, workspace_id: uuid.UUID, lesson_period_id: uuid.UUID
    ) -> None:
        if not await self._repository.lesson_in_workspace(db, workspace_id, lesson_period_id):
            raise TeachingSequenceApplicationError(404, "workspace_or_lesson_not_found")
