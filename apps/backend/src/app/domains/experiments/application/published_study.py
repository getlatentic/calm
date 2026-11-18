"""The published study: its lessons, which anyone may read, and nothing else."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class PublishedLesson:
    """One lesson of the published study, as the study page lists it."""

    experiment_id: str
    lesson_title: str
    term: str | None
    week: int | None


class PublishedStudyReader(Protocol):
    async def experiment_is_published(self, experiment_id: str) -> bool: ...

    async def lessons_are_published(self, plan_version_ids: Sequence[str]) -> bool: ...

    async def lessons(self) -> list[PublishedLesson]: ...
