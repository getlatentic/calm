from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.core.infrastructure.models import (
    Artefact,
    ArtefactBuildJob,
    ArtefactPlan,
)


class ArtefactRepository:
    async def save_plan(self, db: AsyncSession, plan: ArtefactPlan) -> ArtefactPlan:
        db.add(plan)
        await db.commit()
        await db.refresh(plan)
        return plan

    async def save_plans(
        self,
        db: AsyncSession,
        *,
        plans: list[ArtefactPlan],
    ) -> None:
        db.add_all(plans)
        await db.commit()

    async def get_plan(
        self,
        db: AsyncSession,
        artefact_plan_id: str,
    ) -> ArtefactPlan | None:
        result = await db.execute(
            select(ArtefactPlan).filter(ArtefactPlan.artefact_plan_id == artefact_plan_id)
        )
        return result.scalars().first()

    async def get_latest_plan(
        self,
        db: AsyncSession,
        *,
        artefact_type: ArtefactType,
        scope: ArtefactScope,
        plan_version_id: str,
        student_id: str | None = None,
        experiment_condition_run_id: str | None = None,
    ) -> ArtefactPlan | None:
        stmt = (
            select(ArtefactPlan)
            .filter(ArtefactPlan.artefact_type == artefact_type.value)
            .filter(ArtefactPlan.scope == scope.value)
            .filter(ArtefactPlan.plan_version_id == plan_version_id)
        )
        if student_id is None:
            stmt = stmt.filter(ArtefactPlan.student_id.is_(None))
        else:
            stmt = stmt.filter(ArtefactPlan.student_id == student_id)
        if experiment_condition_run_id is None:
            stmt = stmt.filter(ArtefactPlan.experiment_condition_run_id.is_(None))
        else:
            stmt = stmt.filter(
                ArtefactPlan.experiment_condition_run_id == experiment_condition_run_id
            )
        result = await db.execute(stmt.order_by(ArtefactPlan.created_at.desc()))
        return result.scalars().first()

    async def save_job(self, db: AsyncSession, job: ArtefactBuildJob) -> ArtefactBuildJob:
        db.add(job)
        await db.commit()
        await db.refresh(job)
        return job

    async def save_jobs(
        self,
        db: AsyncSession,
        *,
        jobs: list[ArtefactBuildJob],
    ) -> None:
        db.add_all(jobs)
        await db.commit()

    async def get_job(self, db: AsyncSession, job_id: str) -> ArtefactBuildJob | None:
        result = await db.execute(
            select(ArtefactBuildJob).filter(ArtefactBuildJob.artefact_build_job_id == job_id)
        )
        return result.scalars().first()

    async def list_jobs(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None,
        batch_id: str | None,
        status: str | None,
        limit: int,
    ) -> list[ArtefactBuildJob]:
        stmt = select(ArtefactBuildJob)
        if plan_version_id:
            stmt = stmt.filter(ArtefactBuildJob.plan_version_id == plan_version_id)
        if batch_id:
            stmt = stmt.filter(ArtefactBuildJob.batch_id == batch_id)
        if status:
            stmt = stmt.filter(ArtefactBuildJob.status == status)
        result = await db.execute(stmt.order_by(ArtefactBuildJob.created_at.desc()).limit(limit))
        return list(result.scalars().all())

    async def save_artefact(self, db: AsyncSession, artefact: Artefact) -> Artefact:
        db.add(artefact)
        await db.commit()
        await db.refresh(artefact)
        return artefact

    async def get_artefact(self, db: AsyncSession, artefact_id: str) -> Artefact | None:
        result = await db.execute(select(Artefact).filter(Artefact.artefact_id == artefact_id))
        return result.scalars().first()

    async def list_artefacts_for_student(
        self,
        db: AsyncSession,
        *,
        artefact_type: ArtefactType,
        student_id: str,
        limit: int,
        review_status: str | None = None,
    ) -> list[Artefact]:
        stmt = (
            select(Artefact)
            .filter(Artefact.artefact_type == artefact_type.value)
            .filter(Artefact.student_id == student_id)
        )
        if review_status is not None:
            stmt = stmt.filter(Artefact.review_status == review_status)
        result = await db.execute(stmt.order_by(Artefact.created_at.desc()).limit(limit))
        return list(result.scalars().all())

    async def list_pending_learner_artefacts(
        self,
        db: AsyncSession,
        *,
        artefact_type: ArtefactType,
        plan_version_id: str | None,
        limit: int,
    ) -> list[Artefact]:
        stmt = (
            select(Artefact)
            .filter(Artefact.artefact_type == artefact_type.value)
            .filter(Artefact.scope == ArtefactScope.LEARNER_LEVEL.value)
            .filter(Artefact.review_status == "pending")
        )
        if plan_version_id:
            stmt = stmt.filter(Artefact.plan_version_id == plan_version_id)
        result = await db.execute(stmt.order_by(Artefact.created_at.desc()).limit(limit))
        return list(result.scalars().all())

    async def get_latest_artefact_for_plan_version(
        self,
        db: AsyncSession,
        *,
        artefact_type: ArtefactType,
        scope: ArtefactScope,
        plan_version_id: str,
    ) -> Artefact | None:
        result = await db.execute(
            select(Artefact)
            .filter(Artefact.artefact_type == artefact_type.value)
            .filter(Artefact.scope == scope.value)
            .filter(Artefact.plan_version_id == plan_version_id)
            .order_by(Artefact.created_at.desc())
        )
        return result.scalars().first()
