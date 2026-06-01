from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

LearnerBand = Literal["remediate", "reinforce", "extend"]
ConfidenceLevel = Literal["low", "medium", "high"]
DifficultyLevel = Literal["low", "medium", "high"]

# Mastery thresholds (docs/learner-state-plan.md §5): the band boundaries that
# turn a 0..1 mastery score into an instructional band.
REMEDIATE_BELOW = 0.50
EXTEND_AT_OR_ABOVE = 0.75


def band_for_mastery(mastery: float) -> LearnerBand:
    """Map a 0..1 mastery score to an instructional band.

    Remediate: mastery < 0.50; Reinforce: 0.50 <= mastery < 0.75; Extend: >= 0.75.
    """
    if mastery < REMEDIATE_BELOW:
        return "remediate"
    if mastery < EXTEND_AT_OR_ABOVE:
        return "reinforce"
    return "extend"


class LearnerCurriculumProfile(BaseModel):
    model_config = ConfigDict(extra="forbid")

    field_of_study: str | None = None
    trade_subject: str | None = None
    field_core_subjects: list[str] | None = None


class LearnerPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    language_level: str | None = None
    pace_preference: str | None = None
    time_budget_minutes: int | None = Field(default=None, ge=1)


class ObjectiveLearnerState(BaseModel):
    """Objective-indexed learner state (docs/learner-state-plan.md §5).

    One record per lesson objective: the band drives section-level personalisation
    while misconception / confidence / perceived_difficulty act as secondary
    modifiers. This is the unit of personalisation — the thesis' objective-indexed
    instructional adaptation, not generic learner-preference personalisation.
    """

    model_config = ConfigDict(extra="forbid")

    lesson_objective_id: str = Field(..., min_length=1)
    mastery_score: float | None = Field(default=None, ge=0.0, le=1.0)
    band: LearnerBand
    misconception_code: str | None = None
    misconception_description: str | None = None
    confidence: ConfidenceLevel | None = None
    perceived_difficulty: DifficultyLevel | None = None
    evidence_refs: list[str] = Field(default_factory=list)


class LearnerState(BaseModel):
    model_config = ConfigDict(extra="forbid")

    student_id: str = Field(..., min_length=1)
    diagnostic_id: str | None = None
    curriculum_profile: LearnerCurriculumProfile = Field(default_factory=LearnerCurriculumProfile)
    preferences: LearnerPreferences = Field(default_factory=LearnerPreferences)
    # Objective-indexed state (the thesis personalisation model). Empty when no
    # diagnostic evidence is available (the base pack is then reused as-is).
    objective_states: list[ObjectiveLearnerState] = Field(default_factory=list)
    # Legacy step-mastery signal retained for backward compatibility with the
    # pre-objective-indexed adaptation; superseded by objective_states.
    mastered_step_ids: list[str] = Field(default_factory=list)

    def objective_state_for(self, lesson_objective_id: str) -> ObjectiveLearnerState | None:
        """Return the objective-indexed state for one lesson objective, if present."""
        for state in self.objective_states:
            if state.lesson_objective_id == lesson_objective_id:
                return state
        return None
