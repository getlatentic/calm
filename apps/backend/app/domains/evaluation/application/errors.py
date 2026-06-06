"""Evaluation application error — raised by the services, caught by the api."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class EvaluationApplicationError(Exception):
    status_code: int
    detail: str
