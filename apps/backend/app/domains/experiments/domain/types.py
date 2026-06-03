from __future__ import annotations

from enum import Enum


class Hypothesis(str, Enum):
    H1 = "H1"
    H2 = "H2"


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


class PacketStatus(str, Enum):
    CREATED = "created"
    READY = "ready"
    FAILED = "failed"


class FocalCaseType(str, Enum):
    REMEDIATE = "remediate"
    REINFORCE = "reinforce"
    EXTEND = "extend"
    MIXED_OR_MISCONCEPTION = "mixed_or_misconception"
