from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol, cast

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.build_jobs import ArtefactLifecycleManager
from app.domains.artefacts.core.application.service import ArtefactApplicationService
from app.domains.artefacts.core.infrastructure.models import ArtefactPlan
from app.domains.artefacts.types.post_class_review_pack.infrastructure.repository import (
    PostClassReviewPackRepository,
)
from app.domains.learner_state import LearnerStateService
from app.domains.learner_state.domain.models import LearnerState
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject


class LearnerRecord(Protocol):
    student_id: str
    field_of_study: str | None
    trade_subject: str | None
    field_core_subjects: list[str] | None
    language_level: str | None
    pace_preference: str | None
    time_budget_minutes: int | None


class DiagnosticRecord(Protocol):
    student_id: str
    plan_version_id: str
    results_json: object


class PlanVersionRecord(Protocol):
    version_id: str
    status: str
    session_plan: object


class ReviewPackRepositoryPort(Protocol):
    async def get_learner(self, db: AsyncSession, learner_id: str) -> LearnerRecord | None: ...

    async def get_plan_version(
        self,
        db: AsyncSession,
        plan_version_id: str,
    ) -> PlanVersionRecord | None: ...

    async def get_diagnostic(
        self,
        db: AsyncSession,
        diagnostic_id: str,
    ) -> DiagnosticRecord | None: ...

    async def list_batch_learners(
        self,
        db: AsyncSession,
        *,
        learner_ids: list[str] | None,
        grade: str | None,
        track: str | None,
        class_id: str | None,
        field_of_study: str | None,
    ) -> list[LearnerRecord]: ...


class ArtefactPlanServicePort(Protocol):
    async def get_or_create_class_level_plan(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        session_plan_payload: object,
    ) -> ArtefactPlan: ...

    async def create_learner_level_plan(
        self,
        *,
        db: AsyncSession,
        class_level_plan: ArtefactPlan,
        learner_state: object,
    ) -> ArtefactPlan: ...

    async def get_plan(self, *, db: AsyncSession, artefact_plan_id: str) -> ArtefactPlan | None: ...


class LearnerStateServicePort(Protocol):
    def build(
        self,
        *,
        student_id: str,
        student_profile: object,
        diagnostic_id: str | None = None,
        diagnostic_results: JsonObject | None = None,
    ) -> LearnerState: ...


class BuildJobRecord(Protocol):
    job_id: str


class ArtefactLifecyclePort(Protocol):
    async def create_build_job(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        artefact_plan_id: str | None,
        run_sync: bool,
        allow_unapproved: bool,
        max_retries: int,
        batch_id: str | None = None,
        source: str = "api",
    ) -> BuildJobRecord: ...


@dataclass
class PostClassReviewPackApplicationError(Exception):
    status_code: int
    detail: str


@dataclass(frozen=True)
class ReviewPackBatch:
    batch_id: str
    plan_version_id: str
    learner_ids: list[str]
    artefact_plan_ids: list[str]
    artefact_build_job_ids: list[str]

    @property
    def job_count(self) -> int:
        return len(self.artefact_build_job_ids)


class PostClassReviewPackPlanService:
    def __init__(
        self,
        repository: ReviewPackRepositoryPort | None = None,
        artefact_service: ArtefactPlanServicePort | None = None,
        learner_state_service: LearnerStateServicePort | None = None,
        lifecycle_manager: ArtefactLifecyclePort | None = None,
    ) -> None:
        self.repository = repository or PostClassReviewPackRepository()
        self.artefact_service = artefact_service or ArtefactApplicationService()
        self.learner_state_service = learner_state_service or LearnerStateService()
        self.lifecycle_manager = lifecycle_manager or ArtefactLifecycleManager()

    async def create_learner_plan(
        self,
        *,
        db: AsyncSession,
        learner_id: str,
        plan_version_id: str,
        diagnostic_id: str | None,
    ) -> ArtefactPlan:
        learner = await self.repository.get_learner(db, learner_id)
        if learner is None:
            raise PostClassReviewPackApplicationError(404, "learner_not_found")

        plan_version = await self.repository.get_plan_version(db, plan_version_id)
        if plan_version is None:
            raise PostClassReviewPackApplicationError(404, "plan_version_not_found")

        diagnostic_results = None
        if diagnostic_id is not None:
            diagnostic = await self.repository.get_diagnostic(db, diagnostic_id)
            if diagnostic is None:
                raise PostClassReviewPackApplicationError(404, "diagnostic_not_found")
            if diagnostic.student_id != learner_id:
                raise PostClassReviewPackApplicationError(409, "diagnostic_learner_mismatch")
            if diagnostic.plan_version_id != plan_version_id:
                raise PostClassReviewPackApplicationError(
                    409,
                    "diagnostic_plan_version_mismatch",
                )
            diagnostic_results = self._diagnostic_results(diagnostic.results_json)

        class_level_plan = await self.artefact_service.get_or_create_class_level_plan(
            db=db,
            plan_version_id=plan_version_id,
            session_plan_payload=plan_version.session_plan,
        )
        learner_state = self.learner_state_service.build(
            student_id=learner_id,
            student_profile=learner,
            diagnostic_id=diagnostic_id,
            diagnostic_results=diagnostic_results,
        )
        return await self.artefact_service.create_learner_level_plan(
            db=db,
            class_level_plan=class_level_plan,
            learner_state=learner_state,
        )

    async def get_learner_plan(
        self,
        *,
        db: AsyncSession,
        artefact_plan_id: str,
    ) -> ArtefactPlan:
        plan = await self.artefact_service.get_plan(db=db, artefact_plan_id=artefact_plan_id)
        if plan is None:
            raise PostClassReviewPackApplicationError(404, "artefact_plan_not_found")
        return plan

    async def create_plan_batch(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        learner_ids: list[str] | None,
        grade: str | None,
        track: str | None,
        field_of_study: str | None,
        class_id: str | None,
        max_retries: int,
    ) -> ReviewPackBatch:
        plan_version = await self.repository.get_plan_version(db, plan_version_id)
        if plan_version is None:
            raise PostClassReviewPackApplicationError(404, "plan_version_not_found")
        if plan_version.status != "approved":
            raise PostClassReviewPackApplicationError(409, "plan_version_not_approved")

        learners = await self.repository.list_batch_learners(
            db,
            learner_ids=learner_ids,
            grade=grade,
            track=track,
            class_id=class_id,
            field_of_study=field_of_study,
        )
        if not learners:
            raise PostClassReviewPackApplicationError(404, "no_learners_found")

        class_level_plan = await self.artefact_service.get_or_create_class_level_plan(
            db=db,
            plan_version_id=plan_version_id,
            session_plan_payload=plan_version.session_plan,
        )
        batch_id = self._new_batch_id()
        learner_id_values: list[str] = []
        artefact_plan_ids: list[str] = []
        artefact_build_job_ids: list[str] = []

        for learner in learners:
            learner_state = self.learner_state_service.build(
                student_id=learner.student_id,
                student_profile=learner,
            )
            learner_plan = await self.artefact_service.create_learner_level_plan(
                db=db,
                class_level_plan=class_level_plan,
                learner_state=learner_state,
            )
            job = await self.lifecycle_manager.create_build_job(
                db=db,
                plan_version_id=plan_version_id,
                artefact_plan_id=learner_plan.artefact_plan_id,
                run_sync=False,
                allow_unapproved=False,
                max_retries=max_retries,
                batch_id=batch_id,
                source="post_class_review_pack_batch",
            )
            learner_id_values.append(learner.student_id)
            artefact_plan_ids.append(learner_plan.artefact_plan_id)
            artefact_build_job_ids.append(job.job_id)

        return ReviewPackBatch(
            batch_id=batch_id,
            plan_version_id=plan_version_id,
            learner_ids=learner_id_values,
            artefact_plan_ids=artefact_plan_ids,
            artefact_build_job_ids=artefact_build_job_ids,
        )

    def _diagnostic_results(self, payload: object) -> JsonObject | None:
        if not isinstance(payload, dict):
            return None
        return cast(JsonObject, payload)

    def _new_batch_id(self) -> str:
        return new_public_id(PublicIdPrefix.ARTEFACT_BATCH)
