"""No-LLM tests for the exit-assessment -> objective-indexed diagnostic bridge.

Proves the connection: graded student responses score into the exact results_json
shape, and that shape derives the correct objective bands via LearnerStateService
(the input that drives P1 personalisation).
"""

from __future__ import annotations

from app.domains.assessments.application.scoring import score_objective_diagnostic
from app.domains.assessments.schemas import (
    ExitAssessmentItemResponse,
    ExitAssessmentObjectiveSurvey,
)
from app.domains.learner_state.application.service import LearnerStateService


def _responses() -> list[ExitAssessmentItemResponse]:
    return [
        # lop01: 1/4 correct, a missed item flags the misconception -> remediate
        ExitAssessmentItemResponse(lesson_objective_id="lop01", is_correct=True),
        ExitAssessmentItemResponse(
            lesson_objective_id="lop01",
            is_correct=False,
            misconception_code="area-perimeter-confusion",
        ),
        ExitAssessmentItemResponse(lesson_objective_id="lop01", is_correct=False),
        ExitAssessmentItemResponse(lesson_objective_id="lop01", is_correct=False),
        # lop02: 4/4 correct -> extend
        ExitAssessmentItemResponse(lesson_objective_id="lop02", is_correct=True),
        ExitAssessmentItemResponse(lesson_objective_id="lop02", is_correct=True),
        ExitAssessmentItemResponse(lesson_objective_id="lop02", is_correct=True),
        ExitAssessmentItemResponse(lesson_objective_id="lop02", is_correct=True),
    ]


def test_scoring_produces_objective_indexed_results() -> None:
    survey = [
        ExitAssessmentObjectiveSurvey(lesson_objective_id="lop01", confidence="low"),
        ExitAssessmentObjectiveSurvey(lesson_objective_id="lop02", confidence="high"),
    ]
    results = score_objective_diagnostic(_responses(), survey).model_dump(
        mode="json", exclude_none=True
    )
    by_id = {o["lesson_objective_id"]: o for o in results["objectives"]}
    assert by_id["lop01"] == {
        "lesson_objective_id": "lop01",
        "score": 1,
        "max_score": 4,
        "confidence": "low",
        "misconception_code": "area-perimeter-confusion",
    }
    assert by_id["lop02"]["score"] == 4 and by_id["lop02"]["max_score"] == 4
    assert by_id["lop02"]["confidence"] == "high"
    # mastered objective carries no misconception even if one was passed on a correct item
    assert "misconception_code" not in by_id["lop02"]


def test_scored_results_drive_correct_bands() -> None:
    results = score_objective_diagnostic(_responses()).model_dump(mode="json", exclude_none=True)
    state = LearnerStateService().build(
        student_id="s1", student_profile=object(), diagnostic_results=results
    )
    by_id = {o.lesson_objective_id: o for o in state.objective_states}
    assert by_id["lop01"].band == "remediate"  # 0.25
    assert by_id["lop01"].misconception_code == "area-perimeter-confusion"
    assert by_id["lop02"].band == "extend"  # 1.0


def test_full_mastery_has_no_misconception() -> None:
    results = score_objective_diagnostic(
        [
            ExitAssessmentItemResponse(
                lesson_objective_id="lop01",
                is_correct=True,
                misconception_code="should-be-ignored",
            )
        ]
    ).model_dump(mode="json", exclude_none=True)
    assert "misconception_code" not in results["objectives"][0]
