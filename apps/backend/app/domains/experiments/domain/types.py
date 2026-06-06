from __future__ import annotations

from enum import Enum

# Hypothesis, PacketStatus and FocalCaseType are shared with the evaluation
# domain and now live in the shared kernel; re-exported here so this domain's
# existing call sites keep importing them from ``experiments.domain``.
from app.shared.experiment_enums import (
    FocalCaseType as FocalCaseType,
)
from app.shared.experiment_enums import (
    Hypothesis as Hypothesis,
)
from app.shared.experiment_enums import (
    PacketStatus as PacketStatus,
)


class ConditionCode(str, Enum):
    C0 = "C0"
    C1 = "C1"
    C2 = "C2"
    C3 = "C3"
    C4 = "C4"
    P0 = "P0"
    P1 = "P1"


class ExecutionStatus(str, Enum):
    CREATED = "created"
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class ConditionRunStatus(str, Enum):
    """Status of one ``ExperimentConditionRun``.

    ``SUCCEEDED`` = generation completed; ``NEEDS_REVIEW`` = generated but the
    deterministic validator flagged issues (expert evaluation continues, not
    a hard failure — see ``ConditionedExperimentRunner._persist_run``).
    """

    SUCCEEDED = "succeeded"
    NEEDS_REVIEW = "needs_review"


class ExperimentLifecycleStatus(str, Enum):
    """Distinct from per-execution status; whether the *study* is still running."""

    ACTIVE = "active"
    ENDED = "ended"


class InvestigationStatus(str, Enum):
    """An ``Investigation`` is the parent of one or more experiments; same lifecycle vocab."""

    ACTIVE = "active"
    ENDED = "ended"
