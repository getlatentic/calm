"""Investigation orchestration: the study is the explicit parent of its experiments.

A study groups experiments under a shared hypothesis. It owns its experiments via
the ``Experiment.investigation_db_id`` FK — it is NOT scoped to one workspace, and
its experiments may span several schools/subjects. A study is created empty (name +
optional description); experiments are added to it afterwards.
"""

from __future__ import annotations

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.retry import commit_with_unique_retry
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain.types import ExperimentLifecycleStatus, InvestigationStatus
from app.domains.experiments.infrastructure.models import Investigation
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now


class InvestigationExperimentsResult(BaseModel):
    """The member-experiments rollup returned by the investigation resolver."""

    experiments: list[JsonObject]
    experiment_count: int


class InvestigationApplicationService:
    """Create + resolve studies on top of the experiment machinery."""

    def __init__(
        self,
        repository: ExperimentRepositoryPort | None = None,
    ) -> None:
        self.repository: ExperimentRepositoryPort = repository or ExperimentRepository()

    async def create_investigation(
        self,
        *,
        db: AsyncSession,
        title: str,
        description: str | None = None,
    ) -> Investigation:
        async def _build() -> Investigation:
            # Re-derive the sequence on every attempt so concurrent creators that
            # collide on investigation_code each take the next number rather than
            # surfacing a duplicate-key 500 (commit_with_unique_retry).
            sequence = await self.repository.next_investigation_code_sequence(db)
            investigation = Investigation(
                investigation_id=new_public_id(PublicIdPrefix.INVESTIGATION),
                investigation_code=f"INV-{sequence:04d}",
                title=title.strip() or f"Investigation {sequence:04d}",
                description=(description.strip() or None) if description else None,
                status=InvestigationStatus.ACTIVE,
                created_at=utc_now(),
            )
            db.add(investigation)
            return investigation

        return await commit_with_unique_retry(db, _build, conflict_token="investigation_code")

    async def get_investigation(self, *, db: AsyncSession, investigation_id: str) -> Investigation:
        investigation = await self.repository.get_investigation(db, investigation_id)
        if investigation is None:
            raise ExperimentApplicationError(404, "investigation_not_found")
        return investigation

    async def list_investigations(self, *, db: AsyncSession) -> list[tuple[Investigation, int]]:
        investigations = await self.repository.list_investigations(db)
        out: list[tuple[Investigation, int]] = []
        for investigation in investigations:
            count = await self.repository.count_experiments_for_investigation(db, investigation.id)
            out.append((investigation, count))
        return out

    async def end_investigation(
        self, *, db: AsyncSession, investigation_id: str, ended_by: str | None
    ) -> Investigation:
        """End a study AND cascade to its member experiments.

        Ending a study ends every experiment under it: each still-active member is
        stamped ENDED with the same who/when. Previously only the investigation row was
        updated, leaving member experiments ``active``. The member experiments are
        session-tracked (loaded via the repo), so mutating them and committing once via
        ``save_investigation`` persists the whole cascade atomically.
        """
        investigation = await self.get_investigation(db=db, investigation_id=investigation_id)
        ended_at = utc_now()
        experiments = await self.repository.list_experiments_for_investigation(db, investigation.id)
        for experiment in experiments:
            if experiment.lifecycle_status != ExperimentLifecycleStatus.ENDED:
                experiment.lifecycle_status = ExperimentLifecycleStatus.ENDED
                experiment.ended_at = ended_at
                experiment.ended_by = ended_by
        investigation.status = InvestigationStatus.ENDED
        investigation.ended_at = ended_at
        investigation.ended_by = ended_by
        # Commits the investigation AND the mutated member experiments in one transaction.
        return await self.repository.save_investigation(db, investigation)

    async def build_detail(self, *, db: AsyncSession, investigation: Investigation) -> JsonObject:
        """Project each member experiment for the study dashboard."""
        # Imported here to avoid an application-layer import cycle.
        from app.domains.experiments.application.experiment_views import ExperimentViewBuilder

        experiments = await self.repository.list_experiments_for_investigation(db, investigation.id)
        builder = ExperimentViewBuilder(self.repository)
        rows: list[JsonObject] = []
        experiment_count = 0
        for experiment in experiments:
            response, _selected = await builder.build_experiment_view(db=db, experiment=experiment)
            if not response.is_sandbox:
                experiment_count += 1
            lifecycle = response.lifecycle_status
            rows.append(
                {
                    "experiment_id": response.experiment_id,
                    "experiment_code": response.experiment_code,
                    "lesson_period_id": (
                        str(response.lesson_period_id)
                        if response.lesson_period_id is not None
                        else None
                    ),
                    "lesson_title": response.lesson_title,
                    "lesson_subtitle": response.lesson_subtitle,
                    "school_name": response.school_name,
                    "class_name": response.class_name,
                    "subject_name": response.subject_name,
                    "grade_level": response.grade_level,
                    "term": response.term,
                    "plan_version_id": response.plan_version_id,
                    "status": response.status,
                    "lifecycle_status": getattr(lifecycle, "value", str(lifecycle)),
                    "is_sandbox": response.is_sandbox,
                }
            )

        return InvestigationExperimentsResult(
            experiments=rows,
            experiment_count=experiment_count,
        ).model_dump(mode="json")
