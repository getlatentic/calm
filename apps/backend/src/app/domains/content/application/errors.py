"""The one error the content use cases raise, carrying its HTTP status."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class ContentError(Exception):
    status_code: int
    detail: str
