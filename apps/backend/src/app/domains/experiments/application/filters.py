"""What one ``GET /experiments`` request asks for, carried from the route to the SQL.

Every filter, the free-text ``query`` included, is applied in the database
(``infrastructure.experiment_list_statement``), so a page and its total come from the same rows.
The model is frozen and forbids unknown fields: an unknown filter is an error, not a no-op.
"""

from __future__ import annotations

from uuid import UUID

from calm_study.design.types import Hypothesis
from pydantic import BaseModel, ConfigDict


class ExperimentListFilters(BaseModel):
    """Shape of one ``GET /experiments`` request, propagated through the read chain."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    school_id: UUID | None = None
    teacher_id: UUID | None = None
    workspace_id: UUID | None = None
    plan_version_id: str | None = None
    experiment_code: str | None = None
    hypothesis: Hypothesis | None = None
    status: str | None = None
    query: str | None = None
