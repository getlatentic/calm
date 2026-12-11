"""The plan version a lesson's materials are made from: approved if one is, else its draft."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus


@dataclass(frozen=True)
class VersionStanding:
    """What picks a plan version as the current one."""

    version_id: str
    status: PlanVersionStatus
    approved_at: datetime | None
    created_at: datetime

    @property
    def approved(self) -> bool:
        return self.status is PlanVersionStatus.APPROVED


def current_version(versions: Sequence[VersionStanding]) -> VersionStanding | None:
    """The newest approved version, else the newest draft; none when no version is live."""
    approved = [v for v in versions if v.approved]
    if approved:
        return max(approved, key=lambda v: (v.approved_at or v.created_at, v.created_at))
    drafts = [v for v in versions if v.status is PlanVersionStatus.DRAFT]
    return max(drafts, key=lambda v: v.created_at, default=None)
