from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ObjectiveBand = Literal["remediate", "reinforce", "extend"]
SignalLevel = Literal["low", "medium", "high"]


class ObjectiveLearnerState(BaseModel):
    """Per-objective learner state (the thesis personalisation unit).

    Derived from the post-class diagnostic: one record per lesson objective.
    `band` is assigned from mastery (remediate < 0.50 <= reinforce < 0.75 <= extend).
    """

    model_config = ConfigDict(extra="forbid")

    lesson_objective_id: str = Field(..., min_length=1)
    mastery_score: float | None = Field(default=None, ge=0.0, le=1.0)
    band: ObjectiveBand
    misconception_code: str | None = None
    misconception_description: str | None = None
    confidence: SignalLevel | None = None
    perceived_difficulty: SignalLevel | None = None
    evidence_refs: list[str] = Field(default_factory=list)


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


class LearnerState(BaseModel):
    model_config = ConfigDict(extra="forbid")

    student_id: str = Field(..., min_length=1)
    diagnostic_id: str | None = None
    curriculum_profile: LearnerCurriculumProfile = Field(default_factory=LearnerCurriculumProfile)
    preferences: LearnerPreferences = Field(default_factory=LearnerPreferences)
    mastered_step_ids: list[str] = Field(default_factory=list)
    objective_states: list[ObjectiveLearnerState] = Field(default_factory=list)

    def objective_state(self, lesson_objective_id: str | None) -> ObjectiveLearnerState | None:
        if not lesson_objective_id:
            return None
        for state in self.objective_states:
            if state.lesson_objective_id == lesson_objective_id:
                return state
        return None
