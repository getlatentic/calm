"""The approval gate, the class test's release, and the revision conversation, as adapters."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.errors import ArtefactRevisionError
from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefacts.core.application.build_jobs import ArtefactLifecycleError
from app.domains.artefacts.core.application.service import ArtefactApplicationError
from app.domains.artefacts.core.infrastructure.wiring import build_lifecycle_manager
from app.domains.assessments.application.service import (
    AssessmentApplicationError,
    AssessmentApplicationService,
)
from app.domains.materials.application.errors import MaterialError


class LifecycleApprover:
    """The artefact core's approval: a version check, then a kept approval."""

    async def approve(
        self,
        db: AsyncSession,
        *,
        material_id: str,
        expected_version: int | None,
        approved_by: str | None,
    ) -> None:
        try:
            await build_lifecycle_manager().approve_artefact(
                db=db,
                artefact_id=material_id,
                reviewed_by=approved_by,
                expected_version=expected_version,
            )
        except (ArtefactLifecycleError, ArtefactApplicationError) as error:
            raise MaterialError(error.status_code, error.detail) from error


class AssessmentRelease:
    """Sends the class test to its students, as the assessment workflow always has."""

    async def release(self, db: AsyncSession, *, plan_version_id: str, released_by: str) -> None:
        try:
            await AssessmentApplicationService().release_assessment(
                db=db, plan_version_id=plan_version_id, released_by=released_by
            )
        except AssessmentApplicationError as error:
            raise MaterialError(error.status_code, error.detail) from error


class RevisionConversation:
    """The existing revision conversation; building it opens the executors' models."""

    async def revise(
        self,
        db: AsyncSession,
        *,
        stored_type: str,
        subject_id: str,
        feedback: str,
        requested_by: str | None,
    ) -> RevisionRecord:
        from app.domains.artefact_revision.infrastructure.wiring import (
            build_artefact_revision_service,
        )

        service = build_artefact_revision_service()
        try:
            thread = await service.get_or_create_thread(
                db=db, artefact_type=stored_type, subject_id=subject_id, created_by=requested_by
            )
            turn, _outcome = await service.submit_turn(
                db=db, thread_id=thread.revision_thread_id, instruction=feedback, highlight=None
            )
        except ArtefactRevisionError as error:
            raise MaterialError(error.status_code, error.detail) from error
        return RevisionRecord(
            turn_number=turn.turn_number,
            instruction=turn.instruction,
            summary=turn.summary,
            result_version_id=turn.result_version_id,
            created_at=turn.created_at,
        )

    async def history(
        self, db: AsyncSession, *, stored_type: str, subject_id: str
    ) -> list[RevisionRecord]:
        from app.domains.artefact_revision.application.service import ArtefactRevisionService

        # Reading history needs no executor, so no model is opened for it.
        return await ArtefactRevisionService(()).history(
            db=db, artefact_type=stored_type, subject_id=subject_id
        )
