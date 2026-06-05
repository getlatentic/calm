from __future__ import annotations

from enum import Enum

# Hypothesis, PacketStatus and FocalCaseType are shared with the evaluation
# domain and now live in the shared kernel; re-exported here so this domain's
# existing call sites keep importing them from ``experiments.domain``.
from app.shared.experiment_enums import FocalCaseType, Hypothesis, PacketStatus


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


__all__ = [
    "ConditionCode",
    "ExecutionStatus",
    "FocalCaseType",
    "Hypothesis",
    "PacketStatus",
]
