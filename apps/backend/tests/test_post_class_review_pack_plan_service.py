from types import SimpleNamespace
from typing import cast

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import ArtefactPlan
from app.domains.artefacts.types.post_class_review_pack.application.service import (
    ArtefactLifecyclePort,
    ArtefactPlanServicePort,
    PostClassReviewPackPlanService,
    ReviewPackRepositoryPort,
)
from app.domains.learner_state.domain.models import LearnerState


class FakeReviewPackRepository:
    async def get_learner(self, db: AsyncSession, learner_id: str) -> SimpleNamespace:
        return SimpleNamespace(student_id=learner_id)

    async def get_plan_version(
        self,
        db: AsyncSession,
        plan_version_id: str,
    ) -> SimpleNamespace:
        return SimpleNamespace(
            version_id=plan_version_id,
            status="approved",
            session_plan={"subject": "Mathematics"},
        )

    async def list_batch_learners(
        self,
        db: AsyncSession,
        *,
        learner_ids: list[str] | None,
        grade: str | None,
        track: str | None,
        class_id: str | None,
        field_of_study: str | None,
    ) -> list[SimpleNamespace]:
        return [
            SimpleNamespace(
                student_id="ST-1",
                field_of_study="Science",
                trade_subject="Computer hardware and GSM repairs",
                field_core_subjects=["Biology", "Chemistry", "Physics"],
                language_level="standard",
                pace_preference="moderate",
                time_budget_minutes=30,
            ),
            SimpleNamespace(
                student_id="ST-2",
                field_of_study="Science",
                trade_subject="Computer hardware and GSM repairs",
                field_core_subjects=["Biology", "Chemistry", "Physics"],
                language_level="standard",
                pace_preference="fast",
                time_budget_minutes=25,
            ),
        ]

    async def get_diagnostic(
        self,
        db: AsyncSession,
        diagnostic_id: str,
    ) -> SimpleNamespace | None:
        return None


class FakeArtefactService:
    def __init__(self) -> None:
        self.created_learner_plans: list[ArtefactPlan] = []

    async def get_or_create_class_level_plan(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        session_plan_payload: object,
    ) -> ArtefactPlan:
        return ArtefactPlan(
            artefact_plan_id="AP-CLASS-1",
            artefact_type="post_class_review_pack",
            plan_version_id=plan_version_id,
            plan_json={},
            scope="class_level",
        )

    async def create_learner_level_plan(
        self,
        *,
        db: AsyncSession,
        class_level_plan: ArtefactPlan,
        learner_state: LearnerState,
    ) -> ArtefactPlan:
        learner_plan = ArtefactPlan(
            artefact_plan_id=f"AP-{learner_state.student_id}",
            artefact_type="post_class_review_pack",
            plan_version_id=class_level_plan.plan_version_id,
            student_id=learner_state.student_id,
            scope="learner_level",
            parent_artefact_plan_id=class_level_plan.artefact_plan_id,
            plan_json={},
        )
        self.created_learner_plans.append(learner_plan)
        return learner_plan

    async def get_plan(self, *, db: AsyncSession, artefact_plan_id: str) -> ArtefactPlan | None:
        return None


class FakeLearnerStateService:
    def build(
        self,
        *,
        student_id: str,
        student_profile: object,
        diagnostic_id: str | None = None,
        diagnostic_results: object = None,
    ) -> LearnerState:
        return LearnerState(student_id=student_id, diagnostic_id=diagnostic_id)


class FakeLifecycleManager:
    def __init__(self) -> None:
        self.created_job_ids: list[str] = []

    async def create_build_job(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        artefact_plan_id: str | None,
        run_sync: bool,
        allow_unapproved: bool,
        max_retries: int,
        batch_id: str | None,
        source: str,
    ) -> SimpleNamespace:
        job_id = f"ABJ-{artefact_plan_id}"
        self.created_job_ids.append(job_id)
        return SimpleNamespace(job_id=job_id)


@pytest.mark.asyncio
async def test_create_plan_batch_runs_use_case_without_http() -> None:
    artefact_service = FakeArtefactService()
    lifecycle_manager = FakeLifecycleManager()
    service = PostClassReviewPackPlanService(
        repository=cast(ReviewPackRepositoryPort, FakeReviewPackRepository()),
        artefact_service=cast(ArtefactPlanServicePort, artefact_service),
        learner_state_service=FakeLearnerStateService(),
        lifecycle_manager=cast(ArtefactLifecyclePort, lifecycle_manager),
    )

    batch = await service.create_plan_batch(
        db=cast(AsyncSession, object()),
        plan_version_id="LPV-1",
        learner_ids=None,
        grade=None,
        track=None,
        field_of_study=None,
        class_id=None,
        max_retries=2,
    )

    assert batch.plan_version_id == "LPV-1"
    assert batch.job_count == 2
    assert batch.learner_ids == ["ST-1", "ST-2"]
    assert batch.artefact_plan_ids == ["AP-ST-1", "AP-ST-2"]
    assert batch.artefact_build_job_ids == [
        "ABJ-AP-ST-1",
        "ABJ-AP-ST-2",
    ]
    assert len(artefact_service.created_learner_plans) == 2
    assert lifecycle_manager.created_job_ids == batch.artefact_build_job_ids
