"""Bring the MSc study into the database as published, and keep it as the code pins it.

Idempotent. A database whose import record matches the pinned release and the importer's
digest is left alone, and the experiment data is not read. Otherwise the fetched release is
checked file by file and imported; a study imported earlier, from another release or by other
code, is withdrawn and imported again in the same transaction. Every host that runs it holds
the same study.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain.study_release import STUDY_INVESTIGATION_ID
from app.domains.experiments.infrastructure.models import Investigation
from app.domains.experiments.infrastructure.study_import_models import StudyImport
from app.domains.experiments.study_import.dataset import ReleasedStudy
from app.domains.experiments.study_import.importer import ImportReport, import_study
from app.domains.experiments.study_import.release import (
    fetched_release,
    importer_digest,
    release,
    release_record,
)

#: The folder holding both datasets, checked to be the pinned release.
Source = Callable[[], Path]


@dataclass(frozen=True)
class Outcome:
    action: str
    report: ImportReport | None = None


async def bring_in_the_study(
    db: AsyncSession, source: Source = fetched_release, *, commit: bool = True
) -> Outcome:
    """Import the pinned study, or replace an import that differs from it; else do nothing."""
    wanted = StudyImport(
        investigation_id=STUDY_INVESTIGATION_ID,
        release=release_record(release()),
        importer=importer_digest(),
    )
    stored = await db.scalar(
        select(StudyImport).where(StudyImport.investigation_id == STUDY_INVESTIGATION_ID)
    )
    if stored is not None and (stored.release, stored.importer) == (
        wanted.release,
        wanted.importer,
    ):
        return Outcome("up to date")
    present = stored is not None or await db.scalar(
        select(Investigation.id).where(Investigation.investigation_id == STUDY_INVESTIGATION_ID)
    )
    study = ReleasedStudy(source())
    report = await import_study(db, study, commit=commit, replace=bool(present), record=wanted)
    return Outcome("replaced" if present else "imported", report)
