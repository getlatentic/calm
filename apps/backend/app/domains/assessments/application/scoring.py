"""Score a student's exit assessment into the objective-indexed diagnostic shape.

Turns per-item student responses (+ an optional per-objective confidence/difficulty
survey) into exactly the `results_json` the personalisation pipeline consumes:

    {"objectives": [{"lesson_objective_id","score","max_score",
                     "confidence?","perceived_difficulty?","misconception_code?"}, ...]}

This is the bridge from the student-facing exit assessment to ObjectiveLearnerState
(LearnerStateService) -> SectionPersonalisationPolicy -> P1 personalisation.
"""

from __future__ import annotations

from collections import OrderedDict

from pydantic import BaseModel

from app.domains.assessments.schemas import (
    ExitAssessmentItemResponse,
    ExitAssessmentObjectiveSurvey,
)
from app.shared.json_types import JsonObject


class ScoredObjectiveDiagnostic(BaseModel):
    """One objective's diagnostic result in the personalisation `results_json`."""

    lesson_objective_id: str
    score: int
    max_score: int
    confidence: str | None = None
    perceived_difficulty: str | None = None
    misconception_code: str | None = None


class ObjectiveDiagnosticResults(BaseModel):
    """The `results_json` contract consumed by LearnerStateService -> P1."""

    objectives: list[ScoredObjectiveDiagnostic]


def score_objective_diagnostic(
    item_responses: list[ExitAssessmentItemResponse],
    survey: list[ExitAssessmentObjectiveSurvey] | None = None,
) -> JsonObject:
    """Aggregate item responses by objective into the diagnostic results shape."""
    survey_by_objective = {entry.lesson_objective_id: entry for entry in (survey or [])}

    aggregates: OrderedDict[str, dict] = OrderedDict()
    for response in item_responses:
        agg = aggregates.setdefault(
            response.lesson_objective_id,
            {"score": 0, "max_score": 0, "misconceptions": []},
        )
        agg["max_score"] += 1
        if response.is_correct:
            agg["score"] += 1
        elif response.misconception_code:
            # A missed item's flagged misconception is the diagnostic signal.
            agg["misconceptions"].append(response.misconception_code)

    objectives: list[ScoredObjectiveDiagnostic] = []
    for objective_id, agg in aggregates.items():
        survey_entry = survey_by_objective.get(objective_id)
        # Only surface a misconception when the objective is not fully mastered.
        surfaces_misconception = bool(agg["misconceptions"]) and agg["score"] < agg["max_score"]
        objectives.append(
            ScoredObjectiveDiagnostic(
                lesson_objective_id=objective_id,
                score=agg["score"],
                max_score=agg["max_score"],
                confidence=(
                    survey_entry.confidence if survey_entry and survey_entry.confidence else None
                ),
                perceived_difficulty=(
                    survey_entry.perceived_difficulty
                    if survey_entry and survey_entry.perceived_difficulty
                    else None
                ),
                misconception_code=agg["misconceptions"][0] if surfaces_misconception else None,
            )
        )

    return ObjectiveDiagnosticResults(objectives=objectives).model_dump(
        mode="json", exclude_none=True
    )
