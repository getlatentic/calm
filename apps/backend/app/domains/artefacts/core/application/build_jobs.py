from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.artefacts.core.application.job_runner import ArtefactJobRunner
from app.domains.artefacts.core.application.replay_log import build_replay_log
from app.domains.artefacts.core.application.service import ArtefactApplicationService
from app.domains.artefacts.core.application.status_publisher import publish_build_job_status
from app.domains.artefacts.core.infrastructure.models import (
    Artefact,
    ArtefactBuildJob,
    ArtefactPlan,
)
from app.domains.artefacts.core.tasks import run_artefact_build_job
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.shared.json_types import JsonObject


@dataclass
class ArtefactLifecycleError(Exception):
    status_code: int
    detail: str


class ArtefactLifecycleManager:
    def __init__(
        self,
        artefact_service: ArtefactApplicationService | None = None,
        runner: ArtefactJobRunner | None = None,
    ) -> None:
        self.artefact_service = artefact_service or ArtefactApplicationService()
        self.runner = runner or ArtefactJobRunner(self.artefact_service)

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
        experiment_condition_run_id: str | None = None,
        extra_run_metadata: dict | None = None,
    ) -> ArtefactBuildJob:
        plan_version = await self._get_plan_version(db=db, plan_version_id=plan_version_id)
        if plan_version is None:
            raise ArtefactLifecycleError(404, "plan_version_not_found")
        if not allow_unapproved and plan_version.status != "approved":
            raise ArtefactLifecycleError(409, "plan_version_not_approved")

        artefact_plan = None
        if artefact_plan_id:
            artefact_plan = await self.artefact_service.get_plan(
                db=db,
                artefact_plan_id=artefact_plan_id,
            )
            if artefact_plan is None:
                raise ArtefactLifecycleError(404, "artefact_plan_not_found")
            if artefact_plan.plan_version_id != plan_version_id:
                raise ArtefactLifecycleError(409, "artefact_plan_version_mismatch")
        else:
            artefact_plan = await self.artefact_service.get_or_create_class_level_plan(
                db=db,
                plan_version_id=plan_version_id,
                session_plan_payload=plan_version.session_plan,
                experiment_condition_run_id=experiment_condition_run_id,
            )

        requested_at = datetime.now(timezone.utc).isoformat()
        run_metadata = {
            "requested_at": requested_at,
            "run_sync": run_sync,
            "max_retries": max_retries,
            "source": source,
        }
        if extra_run_metadata:
            run_metadata.update(extra_run_metadata)
        # Replayable production log (owner mandate): stamp full provenance so any
        # artefact can be deterministically re-derived or audited.
        run_metadata["replay_log"] = self._build_replay_log(
            artefact_plan=artefact_plan,
            plan_version=plan_version,
            generated_at=requested_at,
            experiment_condition_run_id=experiment_condition_run_id,
        )

        job = await self.artefact_service.create_build_job(
            db=db,
            artefact_plan=artefact_plan,
            batch_id=batch_id,
            run_metadata=run_metadata,
            experiment_condition_run_id=experiment_condition_run_id,
        )
        publish_build_job_status(job)

        if run_sync:
            return await self.runner.run(
                db,
                job,
                max_retries=max_retries,
                status_callback=publish_build_job_status,
            )

        try:
            run_artefact_build_job.delay(job.job_id, max_retries)
        except Exception as exc:  # pragma: no cover - Redis/Celery dependency
            raise ArtefactLifecycleError(503, "queue_unavailable") from exc
        return job

    def _build_replay_log(
        self,
        *,
        artefact_plan: ArtefactPlan,
        plan_version: PlanVersion,
        generated_at: str,
        experiment_condition_run_id: str | None,
    ) -> JsonObject:
        """Assemble the replayable provenance record for this build (owner mandate).

        Captures the resolved inputs (the teacher-confirmed session plan + the
        artefact plan), the model/prompt/corpus versions, and — for personalised
        packs — the learner-state snapshot, so the artefact can be re-derived or
        audited from run_metadata alone.
        """
        learner_state = (
            artefact_plan.learner_state_snapshot_json
            if isinstance(artefact_plan.learner_state_snapshot_json, dict)
            else None
        )
        inputs: JsonObject = {
            "session_plan": plan_version.session_plan or {},
            "artefact_plan_json": artefact_plan.plan_json or {},
        }
        return build_replay_log(
            artefact_type=artefact_plan.artefact_type,
            scope=artefact_plan.scope,
            plan_version_id=artefact_plan.plan_version_id,
            model_name=CONFIG.dspy_model,
            prompt_version=CONFIG.reproducibility.prompt_version,
            corpus_version=CONFIG.reproducibility.corpus_version,
            generated_at=generated_at,
            inputs=inputs,
            condition_profile=None,
            learner_state=learner_state,
            outputs={
                "artefact_plan_id": artefact_plan.artefact_plan_id,
                "experiment_condition_run_id": experiment_condition_run_id,
            },
        )

    async def get_build_job(
        self,
        *,
        db: AsyncSession,
        artefact_build_job_id: str,
    ) -> ArtefactBuildJob:
        job = await self.artefact_service.get_job(db=db, job_id=artefact_build_job_id)
        if job is None:
            raise ArtefactLifecycleError(404, "job_not_found")
        return job

    async def list_build_jobs(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str | None,
        batch_id: str | None,
        status: str | None,
        limit: int,
    ) -> list[ArtefactBuildJob]:
        return await self.artefact_service.list_jobs(
            db=db,
            plan_version_id=plan_version_id,
            batch_id=batch_id,
            status=status,
            limit=limit,
        )

    async def get_artefact(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> Artefact:
        artefact = await self.artefact_service.get_artefact(db=db, artefact_id=artefact_id)
        if artefact is None:
            raise ArtefactLifecycleError(404, "artefact_not_found")
        return artefact

    async def list_learner_artefacts(
        self,
        *,
        db: AsyncSession,
        learner_id: str | None,
        plan_version_id: str | None,
        limit: int,
    ) -> list[Artefact]:
        if learner_id:
            return await self.artefact_service.list_artefacts_for_student(
                db=db,
                student_id=learner_id,
                limit=limit,
            )
        if plan_version_id:
            artefact = await self.artefact_service.get_latest_class_level_artefact(
                db=db,
                plan_version_id=plan_version_id,
            )
            return [artefact] if artefact is not None else []
        return []

    async def export_artefact(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> Artefact:
        artefact = await self.get_artefact(db=db, artefact_id=artefact_id)
        return await self.artefact_service.export_review_pack(db=db, artefact=artefact)

    async def resolve_download_manifest_path(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> tuple[Artefact, str]:
        artefact = await self.get_artefact(db=db, artefact_id=artefact_id)
        return await self.artefact_service.resolve_manifest_path(db=db, artefact=artefact)

    async def _get_plan_version(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
    ) -> PlanVersion | None:
        result = await db.execute(
            select(PlanVersion).filter(PlanVersion.version_id == plan_version_id)
        )
        return result.scalars().first()
