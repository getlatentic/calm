from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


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
