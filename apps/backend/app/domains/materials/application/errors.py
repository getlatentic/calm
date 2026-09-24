"""The one error the materials use cases raise, carrying its HTTP status."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class MaterialError(Exception):
    status_code: int
    detail: str
