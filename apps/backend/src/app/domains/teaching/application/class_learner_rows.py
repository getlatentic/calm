"""One learner of a class as the class list shows them.

Their latest test, the way they are going, and the objective they most need help with.
"""

from __future__ import annotations

from app.domains.teaching.domain.class_test_outcome import objective_outcomes, outcome_of, weakest
from app.domains.teaching.infrastructure.class_test_repository import ClassLearnerRow
from app.domains.teaching.infrastructure.review_queue_repository import LearnerNotes
from app.domains.teaching.schemas import (
    ClassLearnerResponse,
    LastClassTestResponse,
    TestScoreResponse,
)


def _weakest_objective(row: ClassLearnerRow, texts: dict[tuple[str, str], str]) -> str | None:
    test = row.latest_test
    if test is None:
        return None
    found = weakest(objective_outcomes(row.student_id, test.results))
    if found is None:
        return None
    return texts.get((test.plan_version_id, found.lesson_objective_id), found.lesson_objective_id)


def class_learner(
    row: ClassLearnerRow, texts: dict[tuple[str, str], str], notes: LearnerNotes
) -> ClassLearnerResponse:
    """The learner's row, from their newest tests (newest first) and their notes."""
    scored = [(test, outcome_of(row.student_id, test.results)) for test in row.recent_tests]
    placed = [(test, outcome) for test, outcome in scored if outcome is not None]
    latest = placed[0] if placed and placed[0][0] is row.latest_test else None
    return ClassLearnerResponse(
        student_id=row.student_id,
        full_name=row.full_name,
        last_test=(
            LastClassTestResponse(
                lesson_title=latest[0].lesson_title,
                band=latest[1].band,
                correct=latest[1].correct,
                out_of=latest[1].out_of,
                taken_at=latest[0].taken_at,
            )
            if latest
            else None
        ),
        recent=[
            TestScoreResponse(band=outcome.band, correct=outcome.correct, out_of=outcome.out_of)
            for _, outcome in reversed(placed)
        ],
        weakest_objective=_weakest_objective(row, texts) if latest else None,
        notes_to_review=notes.to_review,
        notes_approved=notes.approved,
    )
