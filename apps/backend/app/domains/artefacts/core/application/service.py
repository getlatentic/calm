from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import cast

from pydantic import BaseModel, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.definitions import (
    AdaptiveArtefactDefinition,
    AuthoredArtefactDefinition,
    ErasedArtefactBuilder,
)
from app.domains.artefacts.core.domain.registry import ArtefactTypeRegistry
from app.domains.artefacts.core.domain.types import (
    DEFAULT_ARTEFACT_TYPE,
    ArtefactScope,
    ArtefactType,
)
from app.domains.artefacts.core.infrastructure.artefact_store import ArtefactStore
from app.domains.artefacts.core.infrastructure.models import (
    Artefact,
    ArtefactBuildJob,
    ArtefactPlan,
)
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.types.post_class_review_pack.application.builder import (
    PostClassReviewPackBuilder,
)
from app.domains.artefacts.types.post_class_review_pack.schemas import (
    ClassLevelPostClassReviewPackPlan,
    LearnerLevelPostClassReviewPackPlan,
    PostClassReviewPack,
)
from app.domains.learner_state.domain.models import LearnerState
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now

MANIFEST_PATH_KEY = "manifest_path"


@dataclass
class ArtefactApplicationError(Exception):
    status_code: int
    detail: str


class ArtefactApplicationService:
    def __init__(
        self,
        repository: ArtefactRepository | None = None,
        registry: ArtefactTypeRegistry | None = None,
        artefact_store: ArtefactStore | None = None,
    ) -> None:
        self.repository = repository or ArtefactRepository()
        self.registry = registry or self._default_registry()
        self.artefact_store = artefact_store or ArtefactStore()

    def _default_registry(self) -> ArtefactTypeRegistry:
        registry = ArtefactTypeRegistry()
        registry.register(
            AuthoredArtefactDefinition(
                artefact_type=ArtefactType.LESSON_PLAN,
                lifecycle_owner="artefacts.types.lesson_plan",
                drafting_owner="artefacts.types.lesson_plan.drafting",
            )
        )
        registry.register(
            AuthoredArtefactDefinition(
                artefact_type=ArtefactType.LESSON_NOTE,
                lifecycle_owner="artefacts.types.lesson_note",
                drafting_owner="artefacts.types.lesson_note",
            )
        )
        registry.register(
            AdaptiveArtefactDefinition(
                artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK,
                lifecycle_owner="artefacts.types.post_class_review_pack",
                drafting_owner="artefacts.types.post_class_review_pack",
                builder=cast(ErasedArtefactBuilder, PostClassReviewPackBuilder()),
            )
        )
        return registry

    async def get_or_create_class_level_plan(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        session_plan_payload: object,
        artefact_type: ArtefactType = DEFAULT_ARTEFACT_TYPE,
        experiment_condition_run_id: str | None = None,
    ) -> ArtefactPlan:
        existing = await self.repository.get_latest_plan(
            db,
            artefact_type=artefact_type,
            scope=ArtefactScope.CLASS_LEVEL,
            plan_version_id=plan_version_id,
            experiment_condition_run_id=experiment_condition_run_id,
        )
        if existing is not None:
            return existing

        session_plan = self._session_plan(session_plan_payload)
        builder = self.registry.builder_for(artefact_type)
        artefact_plan_id = self._new_artefact_plan_id()
        plan_model = builder.build_class_level_plan(
            artefact_plan_id=artefact_plan_id,
            plan_version_id=plan_version_id,
            session_plan=session_plan,
        )
        plan_record = ArtefactPlan(
            artefact_plan_id=artefact_plan_id,
            artefact_type=artefact_type.value,
            scope=ArtefactScope.CLASS_LEVEL.value,
            plan_version_id=plan_version_id,
            student_id=None,
            parent_artefact_plan_id=None,
            experiment_condition_run_id=experiment_condition_run_id,
            plan_json=plan_model.model_dump(mode="json", exclude_none=True),
            learner_state_snapshot_json=None,
            status="draft",
        )
        return await self.repository.save_plan(db, plan_record)

    async def create_learner_level_plan(
        self,
        *,
        db: AsyncSession,
        class_level_plan: ArtefactPlan,
        learner_state: LearnerState,
        experiment_condition_run_id: str | None = None,
    ) -> ArtefactPlan:
        builder = self.registry.builder_for(ArtefactType(class_level_plan.artefact_type))
        class_plan_model = builder.parse_plan(
            class_level_plan.plan_json,
            scope=ArtefactScope.CLASS_LEVEL,
        )
        if not isinstance(class_plan_model, ClassLevelPostClassReviewPackPlan):
            raise ArtefactApplicationError(500, "class_level_plan_invalid")
        artefact_plan_id = self._new_artefact_plan_id()
        learner_plan = builder.build_learner_level_plan(
            artefact_plan_id=artefact_plan_id,
            class_level_plan=class_plan_model,
            learner_state=learner_state,
        )
        plan_record = ArtefactPlan(
            artefact_plan_id=artefact_plan_id,
            artefact_type=class_level_plan.artefact_type,
            scope=ArtefactScope.LEARNER_LEVEL.value,
            plan_version_id=class_level_plan.plan_version_id,
            student_id=learner_state.student_id,
            parent_artefact_plan_id=class_level_plan.artefact_plan_id,
            experiment_condition_run_id=experiment_condition_run_id,
            plan_json=learner_plan.model_dump(mode="json", exclude_none=True),
            learner_state_snapshot_json=learner_state.model_dump(mode="json", exclude_none=True),
            status="draft",
        )
        return await self.repository.save_plan(db, plan_record)

    async def create_build_job(
        self,
        *,
        db: AsyncSession,
        artefact_plan: ArtefactPlan,
        batch_id: str | None,
        run_metadata: dict | None,
        experiment_condition_run_id: str | None = None,
    ) -> ArtefactBuildJob:
        job = ArtefactBuildJob(
            artefact_build_job_id=self._new_job_id(),
            artefact_type=artefact_plan.artefact_type,
            scope=artefact_plan.scope,
            plan_version_id=artefact_plan.plan_version_id,
            source_artefact_plan_id=artefact_plan.artefact_plan_id,
            artefact_id=None,
            experiment_condition_run_id=(
                experiment_condition_run_id or artefact_plan.experiment_condition_run_id
            ),
            student_id=artefact_plan.student_id,
            batch_id=batch_id,
            status="queued",
            attempts=0,
            run_metadata=run_metadata,
        )
        return await self.repository.save_job(db, job)

    async def get_plan(
        self,
        *,
        db: AsyncSession,
        artefact_plan_id: str,
    ) -> ArtefactPlan | None:
        return await self.repository.get_plan(db, artefact_plan_id)

    async def get_job(
        self,
        *,
        db: AsyncSession,
        job_id: str,
    ) -> ArtefactBuildJob | None:
        return await self.repository.get_job(db, job_id)

    async def list_jobs(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str | None,
        batch_id: str | None,
        status: str | None,
        limit: int,
    ) -> list[ArtefactBuildJob]:
        return await self.repository.list_jobs(
            db,
            plan_version_id=plan_version_id,
            batch_id=batch_id,
            status=status,
            limit=limit,
        )

    async def run_build_job(self, *, db: AsyncSession, job: ArtefactBuildJob) -> ArtefactBuildJob:
        artefact_plan = await self.repository.get_plan(db, job.source_artefact_plan_id or "")
        if artefact_plan is None:
            raise ArtefactApplicationError(404, "artefact_plan_not_found")
        builder = self.registry.builder_for(ArtefactType(job.artefact_type))
        plan_model = builder.parse_plan(
            artefact_plan.plan_json,
            scope=ArtefactScope(job.scope),
        )
        job.status = "running"
        job.attempts = (job.attempts or 0) + 1
        job.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(job)
        manifest = await builder.render_artefact(
            artefact_id=self._new_artefact_id(),
            artefact_scope=ArtefactScope(job.scope),
            plan_version_id=job.plan_version_id,
            plan=plan_model,
            job_id=job.artefact_build_job_id,
        )
        manifest_payload = self._manifest_payload(manifest)
        artefact = Artefact(
            artefact_id=self._required_manifest_id(manifest_payload),
            artefact_type=job.artefact_type,
            scope=job.scope,
            source_artefact_plan_id=artefact_plan.artefact_plan_id,
            parent_artefact_id=None,
            experiment_condition_run_id=job.experiment_condition_run_id,
            plan_version_id=job.plan_version_id,
            student_id=job.student_id,
            manifest_json=manifest_payload,
            artefact_refs=None,
        )
        artefact = await self.repository.save_artefact(db, artefact)
        job.status = "succeeded"
        job.artefact_id = artefact.artefact_id
        job.error_message = None
        job.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(job)
        return job

    async def get_artefact(
        self,
        *,
        db: AsyncSession,
        artefact_id: str,
    ) -> Artefact | None:
        return await self.repository.get_artefact(db, artefact_id)

    async def list_artefacts_for_student(
        self,
        *,
        db: AsyncSession,
        student_id: str,
        limit: int,
        artefact_type: ArtefactType = DEFAULT_ARTEFACT_TYPE,
        review_status: str | None = None,
    ) -> list[Artefact]:
        return await self.repository.list_artefacts_for_student(
            db,
            artefact_type=artefact_type,
            student_id=student_id,
            limit=limit,
            review_status=review_status,
        )

    async def list_pending_learner_artefacts(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str | None,
        limit: int,
        artefact_type: ArtefactType = DEFAULT_ARTEFACT_TYPE,
    ) -> list[Artefact]:
        return await self.repository.list_pending_learner_artefacts(
            db,
            artefact_type=artefact_type,
            plan_version_id=plan_version_id,
            limit=limit,
        )

    async def approve_artefact(
        self,
        *,
        db: AsyncSession,
        artefact: Artefact,
        reviewed_by: str | None,
    ) -> Artefact:
        artefact.review_status = "approved"
        artefact.reviewed_at = utc_now()
        artefact.reviewed_by = reviewed_by
        await db.commit()
        await db.refresh(artefact)
        return artefact

    async def get_latest_class_level_artefact(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        artefact_type: ArtefactType = DEFAULT_ARTEFACT_TYPE,
    ) -> Artefact | None:
        return await self.repository.get_latest_artefact_for_plan_version(
            db,
            artefact_type=artefact_type,
            scope=ArtefactScope.CLASS_LEVEL,
            plan_version_id=plan_version_id,
        )

    async def export_review_pack(self, *, db: AsyncSession, artefact: Artefact) -> Artefact:
        artefact.artefact_refs = self.artefact_store.export_review_pack(
            artefact.artefact_id,
            artefact.manifest_json,
        )
        await db.commit()
        await db.refresh(artefact)
        return artefact

    async def resolve_manifest_path(
        self,
        *,
        db: AsyncSession,
        artefact: Artefact,
    ) -> tuple[Artefact, str]:
        manifest_path = self._existing_manifest_path(artefact)
        if manifest_path is None:
            artefact = await self.export_review_pack(db=db, artefact=artefact)
            manifest_path = self._existing_manifest_path(artefact)
        if manifest_path is None:
            raise ArtefactApplicationError(500, "export_failed")
        return artefact, manifest_path

    def parse_plan_payload(
        self,
        *,
        artefact_type: ArtefactType,
        scope: ArtefactScope,
        payload: object,
    ) -> ClassLevelPostClassReviewPackPlan | LearnerLevelPostClassReviewPackPlan:
        builder = self.registry.builder_for(artefact_type)
        plan = builder.parse_plan(payload, scope=scope)
        if not isinstance(
            plan,
            (ClassLevelPostClassReviewPackPlan, LearnerLevelPostClassReviewPackPlan),
        ):
            raise ArtefactApplicationError(500, "artefact_plan_invalid")
        return plan

    def parse_review_pack(self, payload: object) -> PostClassReviewPack:
        builder = self.registry.builder_for(DEFAULT_ARTEFACT_TYPE)
        manifest = builder.parse_manifest(payload)
        if not isinstance(manifest, PostClassReviewPack):
            raise ArtefactApplicationError(500, "artefact_manifest_invalid")
        return manifest

    def _session_plan(self, payload: object) -> SessionPlanView:
        if not isinstance(payload, dict) or not payload:
            raise ArtefactApplicationError(422, "session_plan_missing")
        try:
            return SessionPlanView.model_validate(payload)
        except ValidationError as exc:
            raise ArtefactApplicationError(422, "session_plan_invalid") from exc

    def _new_artefact_plan_id(self) -> str:
        return new_public_id(PublicIdPrefix.ARTEFACT_PLAN)

    def _new_artefact_id(self) -> str:
        return new_public_id(PublicIdPrefix.ARTEFACT)

    def _manifest_payload(self, manifest: BaseModel) -> dict[str, object]:
        return cast(dict[str, object], manifest.model_dump(mode="json", exclude_none=True))

    def _required_manifest_id(self, manifest_payload: dict[str, object]) -> str:
        artefact_id = manifest_payload.get("artefact_id")
        if isinstance(artefact_id, str) and artefact_id:
            return artefact_id
        raise ArtefactApplicationError(500, "artefact_manifest_missing_id")

    def _new_job_id(self) -> str:
        return new_public_id(PublicIdPrefix.ARTEFACT_BUILD_JOB)

    def _existing_manifest_path(self, artefact: Artefact) -> str | None:
        if not artefact.artefact_refs:
            return None
        manifest_path = artefact.artefact_refs.get(MANIFEST_PATH_KEY)
        if not manifest_path:
            return None
        if not Path(str(manifest_path)).exists():
            return None
        return str(manifest_path)
