"""Single owner of the production-state → spec-state translation.

Two call sites used to keep their own copy of this 8-line mapper
(``_to_spec_state`` in `student_pack_service.py`, ``_to_spec_objective_state``
in `execution_service.py`) — same body, two files. P4.7 extracts the one
authoritative function so adding/removing a field on either side updates a
single spot.
"""

from __future__ import annotations

from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState as SpecObjectiveLearnerState,
)
from app.domains.learner_state.domain.models import ObjectiveLearnerState


def to_spec_objective_state(state: ObjectiveLearnerState) -> SpecObjectiveLearnerState:
    """Map a production objective-indexed learner state to the spec H2 contract."""
    return SpecObjectiveLearnerState(
        lesson_objective_id=state.lesson_objective_id,
        status=state.band,
        mastery_score=state.mastery_score,
        confidence=state.confidence,
        difficulty=state.perceived_difficulty,
        misconceptions=[state.misconception_code] if state.misconception_code else [],
        evidence_refs=list(state.evidence_refs),
    )
