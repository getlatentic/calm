"""Bulk-import offline rater ratings — the research-manager batch path.

Each ``OfflineRatingRow`` resolves its packet by code + rater by display name
and upserts a single ``EvaluationRating``. Distinct from the interactive
``save_rating`` flow (which goes through full H1/H2 validation): bulk import
treats the source spreadsheet as authoritative and only reports per-row errors
via the ``RatingImportResult`` rollup.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.ports import EvaluationRepositoryPort
from app.domains.evaluation.application.result_schemas import RatingImportResult
from app.domains.evaluation.infrastructure.models import EvaluationRater, EvaluationRating
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now


@dataclass(frozen=True)
class OfflineRatingRow:
    """One row of an offline (bulk) rating import."""

    packet_code: str
    rater_name: str
    overall_score: float
    rubric_scores: dict[str, float]
    notes: str | None = None


class RatingImportApplicationService:
    """Own the bulk offline-import workflow (per-row resolve + upsert + error rollup)."""

    def __init__(self, repository: EvaluationRepositoryPort | None = None) -> None:
        self.repository = repository or EvaluationRepository()

    async def import_ratings(
        self,
        *,
        db: AsyncSession,
        rows: list[OfflineRatingRow],
    ) -> RatingImportResult:
        """Process every row, returning ``(imported, updated, skipped, errors)``."""
        imported = 0
        updated = 0
        skipped = 0
        errors: list[str] = []
        for index, row in enumerate(rows):
            try:
                outcome = await self._upsert_row(db=db, row=row, row_index=index)
            except EvaluationApplicationError as error:
                skipped += 1
                errors.append(f"row {index + 1}: {error.detail}")
                continue
            if outcome is None:
                skipped += 1
                errors.append(f"row {index + 1}: unknown packet_code {row.packet_code}")
            elif outcome == "imported":
                imported += 1
            else:
                updated += 1
        return RatingImportResult(
            imported=imported,
            updated=updated,
            skipped=skipped,
            errors=errors,
        )

    async def _upsert_row(
        self,
        *,
        db: AsyncSession,
        row: OfflineRatingRow,
        row_index: int,
    ) -> str | None:
        """Resolve packet + rater for one row and upsert; ``None`` if the packet is unknown."""
        del row_index  # carried for symmetry with the caller's error-prefix concern
        packet = await self.repository.get_packet_by_code(db, packet_code=row.packet_code)
        if packet is None:
            return None
        rater = await self._identify_rater(db=db, display_name=row.rater_name)
        notes = self._build_notes(row.notes)
        existing = await self.repository.get_rating(
            db, evaluation_packet_db_id=packet.id, rater_db_id=rater.id
        )
        if existing is None:
            await self.repository.save_rating(
                db,
                EvaluationRating(
                    rating_id=new_public_id(PublicIdPrefix.EVALUATION_RATING),
                    evaluation_packet_db_id=packet.id,
                    rater_db_id=rater.id,
                    hypothesis=packet.hypothesis,
                    overall_score=float(row.overall_score),
                    rubric_scores_json=dict(row.rubric_scores),
                    notes_json=notes,
                    created_at=utc_now(),
                    updated_at=utc_now(),
                    submitted_at=utc_now(),
                ),
            )
            return "imported"
        existing.overall_score = float(row.overall_score)
        existing.rubric_scores_json = dict(row.rubric_scores)
        existing.notes_json = notes
        existing.updated_at = utc_now()
        existing.submitted_at = utc_now()
        await self.repository.save_rating(db, existing)
        return "updated"

    async def _identify_rater(
        self,
        *,
        db: AsyncSession,
        display_name: str,
    ) -> EvaluationRater:
        """Find or create the rater for an offline import row (display-name keyed)."""
        normalized = display_name.strip()
        if len(normalized) < 2:
            raise EvaluationApplicationError(422, "rater_name_too_short")
        existing = await self.repository.get_rater_by_name(db, display_name=normalized)
        if existing is not None:
            existing.updated_at = utc_now()
            return await self.repository.save_rater(db, existing)
        rater = EvaluationRater(
            rater_id=new_public_id(PublicIdPrefix.EVALUATION_RATER),
            display_name=normalized,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        return await self.repository.save_rater(db, rater)

    @staticmethod
    def _build_notes(raw_notes: str | None) -> JsonObject:
        """Mark each imported rating as ``source=offline_import`` (+ optional notes text)."""
        notes: JsonObject = {"source": "offline_import"}
        if raw_notes:
            notes["notes"] = raw_notes
        return notes
