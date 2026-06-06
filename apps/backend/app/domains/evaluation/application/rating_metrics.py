"""Shared metrics + predicates over evaluation ratings.

Used by both the statistics reads and the dataset export, so they live here rather
than in either service.
"""

from __future__ import annotations

from collections.abc import Mapping

from app.domains.evaluation.infrastructure.models import EvaluationRating


def mean_score(scores: list[float]) -> float | None:
    return round(sum(scores) / len(scores), 3) if scores else None


def is_synthetic(rating: EvaluationRating) -> bool:
    """Return True when the rating is from the synthetic-rater dry run.

    Marked by ``notes_json.synthetic == True`` on the persisted rating.

    Synthetic ratings are a development proxy and must be excluded from every reported
    (expert) aggregate; they are surfaced separately, clearly labelled.
    """
    notes = rating.notes_json or {}
    return bool(notes.get("synthetic")) if isinstance(notes, Mapping) else False
