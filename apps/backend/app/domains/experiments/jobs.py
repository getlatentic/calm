"""The experiments job a teacher starts: drafting the experiment's own plan."""

from __future__ import annotations

from app.db.session import AsyncSessionLocal
from app.domains.experiments.application.service import ExperimentApplicationService
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.infrastructure.sqlalchemy_experiment_store import (
    SqlAlchemyExperimentStore,
)
from app.shared.json_types import JsonObject


async def draft_experiment_plan(experiment_id: str) -> JsonObject:
    """Draft and bind the experiment's plan, and say which version it is."""
    async with AsyncSessionLocal() as db:
        version_id = await ExperimentApplicationService(
            ExperimentRepository(db)
        ).draft_experiment_plan(
            db=db, authoring_store=SqlAlchemyExperimentStore(db), experiment_id=experiment_id
        )
    return {"experiment_id": experiment_id, "plan_version_id": version_id}
