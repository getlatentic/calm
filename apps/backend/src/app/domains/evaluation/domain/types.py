"""Evaluation-domain enum types (typed status vocab for audit items)."""

from __future__ import annotations

from enum import StrEnum


class AuditItemStatus(StrEnum):
    """An ``EvaluationAuditItem`` is ``READY`` once paired with a rated source excerpt."""

    READY = "ready"
