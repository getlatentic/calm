"""``focal_case_type_for_state`` labels a focal case from the learner's actual
diagnostic bands (their weakest band = greatest need), not their selection order.

Regression guard for the bug where the label was assigned by selection rank
(``FOCAL_CASE_SEQUENCE[rank % 4]``): two learners with identical diagnostics came out
with different types, and a learner with no remediate-level objective was tagged
"remediate" purely for being selected first.
"""

import pytest

from app.domains.experiments.application.execution_service import focal_case_type_for_state
from app.domains.experiments.domain import FocalCaseType
from app.domains.learner_state.domain.models import LearnerState, ObjectiveLearnerState


def _state(*bands: str) -> LearnerState:
    return LearnerState(
        student_id="ST-test",
        objective_states=[
            ObjectiveLearnerState(lesson_objective_id=f"lop{i:02d}", band=band)
            for i, band in enumerate(bands, start=1)
        ],
    )


@pytest.mark.parametrize(
    ("bands", "expected"),
    [
        (("extend", "extend", "extend", "extend"), FocalCaseType.EXTEND),
        (("reinforce", "extend", "extend", "extend"), FocalCaseType.REINFORCE),
        (("reinforce", "reinforce", "extend", "extend"), FocalCaseType.REINFORCE),
        (("remediate", "reinforce", "extend", "extend"), FocalCaseType.REMEDIATE),
        (("remediate",), FocalCaseType.REMEDIATE),
    ],
)
def test_focal_case_type_is_the_weakest_band(
    bands: tuple[str, ...], expected: FocalCaseType
) -> None:
    assert focal_case_type_for_state(_state(*bands)) == expected


def test_identical_diagnostics_get_the_same_type() -> None:
    bands = ("reinforce", "extend", "extend", "extend")
    assert focal_case_type_for_state(_state(*bands)) == focal_case_type_for_state(_state(*bands))


def test_no_diagnostic_evidence_is_unknown() -> None:
    assert focal_case_type_for_state(_state()) == FocalCaseType.MIXED_OR_MISCONCEPTION
