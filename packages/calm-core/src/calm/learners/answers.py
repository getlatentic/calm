"""A learner's answers to a class test, graded against its items, and their survey.

A class test item names its correct option and, for each wrong option, the misconception that
choosing it shows. Grading an answer says whether it is correct and, when it is not, which
misconception it shows; scoring then gathers the graded answers by objective.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field

# Legacy 3-bucket survey answers normalise onto the canonical 1-5 scale
# (learner-model spec: Confidence/Difficulty(s,o) ∈ {1..5}).
_LEGACY_SIGNAL_TO_SCALE = {"low": 2, "medium": 3, "high": 4}


def _coerce_survey_scale(value: object) -> object:
    """Accept legacy "low/medium/high" strings and map them onto 1-5."""
    if isinstance(value, str):
        return _LEGACY_SIGNAL_TO_SCALE.get(value, value)
    return value


SurveyScale = Annotated[int, BeforeValidator(_coerce_survey_scale), Field(ge=1, le=5)]


class ExitAssessmentItemResponse(BaseModel):
    """One graded item (server-derived from the student's selected option).

    The item fields (stem/options/correct/chosen) ride along so the scorer can
    record option-level answer evidence in the diagnostic results — the input
    that lets P1 defuse the learner's actual chosen distractor.
    """

    lesson_objective_id: str = Field(..., min_length=1)
    item_id: str | None = None
    is_correct: bool
    misconception_code: str | None = None
    stem: str | None = None
    options: dict[str, str] | None = None
    correct_option: str | None = None
    chosen_option: str | None = None
    # The teacher's own words for the misconception, where they gave them.
    misconception_why: str | None = None


class ExitAssessmentObjectiveSurvey(BaseModel):
    """Per-objective post-class survey: Confidence + Difficulty on a 1-5 scale.

    Learner-model spec: Confidence(s,o) ("How sure are you that you can do this by
    yourself?") and Difficulty(s,o) ("How difficult was this for you?") are asked
    PER learning objective. Legacy low/medium/high answers coerce onto the scale.
    """

    lesson_objective_id: str = Field(..., min_length=1)
    confidence: SurveyScale | None = None
    perceived_difficulty: SurveyScale | None = None


class ExitAssessmentSessionSurvey(BaseModel):
    """Session-level survey: Interest + Affect, asked once for the whole subtopic.

    Learner-model spec: Interest(s,σ) ("How interested were you in today's topic?")
    and Affect(s,σ) ("How did you feel at the end of the lesson?"), both 1-5.
    """

    interest: SurveyScale | None = None
    affect: SurveyScale | None = None


class ClassTestItem(BaseModel):
    """One multiple-choice question of a class test, as grading reads it."""

    model_config = ConfigDict(extra="ignore")

    item_id: str = Field(..., min_length=1)
    lesson_objective_id: str = Field(..., min_length=1)
    stem: str | None = None
    options: dict[str, str] | None = None
    correct_option: str = Field(..., min_length=1)
    #: The misconception each wrong option shows, by option.
    option_misconceptions: dict[str, str] = Field(default_factory=dict)


class ExitAssessmentAnswer(BaseModel):
    """One MCQ answer: the option key the student selected."""

    item_id: str = Field(..., min_length=1)
    selected_option: str = Field(..., min_length=1)


def grade_answers(
    items: Mapping[str, ClassTestItem], answers: Iterable[ExitAssessmentAnswer]
) -> list[ExitAssessmentItemResponse]:
    """Each answer to a known item, marked correct or with the misconception its option shows."""
    graded: list[ExitAssessmentItemResponse] = []
    for answer in answers:
        item = items.get(answer.item_id)
        if item is None:
            continue
        is_correct = answer.selected_option == item.correct_option
        graded.append(
            ExitAssessmentItemResponse(
                lesson_objective_id=item.lesson_objective_id,
                item_id=answer.item_id,
                is_correct=is_correct,
                misconception_code=None
                if is_correct
                else item.option_misconceptions.get(answer.selected_option),
                stem=item.stem,
                options=item.options,
                correct_option=item.correct_option,
                chosen_option=answer.selected_option,
            )
        )
    return graded
