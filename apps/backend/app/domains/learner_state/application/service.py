from __future__ import annotations

from app.domains.learner_state.domain.models import (
    LearnerCurriculumProfile,
    LearnerPreferences,
    LearnerState,
)
from app.shared.json_types import JsonObject

MASTERED_STEP_IDS_KEY = "mastered_step_ids"


class LearnerStateService:
    def build(
        self,
        *,
        student_id: str,
        student_profile: object,
        diagnostic_id: str | None = None,
        diagnostic_results: JsonObject | None = None,
    ) -> LearnerState:
        return LearnerState(
            student_id=student_id,
            diagnostic_id=diagnostic_id,
            curriculum_profile=LearnerCurriculumProfile(
                field_of_study=getattr(student_profile, "field_of_study", None),
                trade_subject=getattr(student_profile, "trade_subject", None),
                field_core_subjects=getattr(student_profile, "field_core_subjects", None),
            ),
            preferences=LearnerPreferences(
                language_level=getattr(student_profile, "language_level", None),
                pace_preference=getattr(student_profile, "pace_preference", None),
                time_budget_minutes=getattr(student_profile, "time_budget_minutes", None),
            ),
            mastered_step_ids=self._mastered_step_ids(diagnostic_results),
        )

    def _mastered_step_ids(self, diagnostic_results: JsonObject | None) -> list[str]:
        if diagnostic_results is None:
            return []
        raw_step_ids = diagnostic_results.get(MASTERED_STEP_IDS_KEY, [])
        if not isinstance(raw_step_ids, list):
            return []
        return [step_id for step_id in raw_step_ids if isinstance(step_id, str) and step_id]
