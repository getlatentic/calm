from __future__ import annotations

from typing import cast

from app.domains.learner_state.domain.models import (
    LearnerCurriculumProfile,
    LearnerPreferences,
    LearnerState,
    ObjectiveBand,
    ObjectiveLearnerState,
    SignalLevel,
)
from app.shared.json_types import JsonObject

MASTERED_STEP_IDS_KEY = "mastered_step_ids"
OBJECTIVES_KEY = "objectives"

# Mastery -> band thresholds (learner-state-plan.md §5).
REMEDIATE_BELOW = 0.50
EXTEND_AT_OR_ABOVE = 0.75

_SIGNAL_LEVELS = {"low", "medium", "high"}


def _band_for_mastery(mastery: float) -> ObjectiveBand:
    if mastery < REMEDIATE_BELOW:
        return "remediate"
    if mastery < EXTEND_AT_OR_ABOVE:
        return "reinforce"
    return "extend"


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
            objective_states=self._objective_states(diagnostic_results),
        )

    def _mastered_step_ids(self, diagnostic_results: JsonObject | None) -> list[str]:
        if diagnostic_results is None:
            return []
        raw_step_ids = diagnostic_results.get(MASTERED_STEP_IDS_KEY, [])
        if not isinstance(raw_step_ids, list):
            return []
        return [step_id for step_id in raw_step_ids if isinstance(step_id, str) and step_id]

    def _objective_states(
        self, diagnostic_results: JsonObject | None
    ) -> list[ObjectiveLearnerState]:
        """Derive one ObjectiveLearnerState per diagnostic objective.

        Expects diagnostic_results["objectives"] = [{lesson_objective_id, score,
        max_score, confidence?, perceived_difficulty?/difficulty?,
        misconception_code?, misconception_description?, evidence_refs?}, ...].
        """
        if diagnostic_results is None:
            return []
        raw = diagnostic_results.get(OBJECTIVES_KEY)
        if not isinstance(raw, list):
            return []

        states: list[ObjectiveLearnerState] = []
        for item in raw:
            if not isinstance(item, dict):
                continue
            objective_id = item.get("lesson_objective_id")
            if not isinstance(objective_id, str) or not objective_id:
                continue

            mastery = self._mastery(item.get("score"), item.get("max_score"))
            band = _band_for_mastery(mastery if mastery is not None else 0.0)
            states.append(
                ObjectiveLearnerState(
                    lesson_objective_id=objective_id,
                    mastery_score=mastery,
                    band=band,
                    misconception_code=self._opt_str(item.get("misconception_code")),
                    misconception_description=self._opt_str(item.get("misconception_description")),
                    confidence=self._signal(item.get("confidence")),
                    perceived_difficulty=self._signal(
                        item.get("perceived_difficulty") or item.get("difficulty")
                    ),
                    evidence_refs=self._evidence_refs(item),
                )
            )
        return states

    @staticmethod
    def _mastery(score: object, max_score: object) -> float | None:
        if not isinstance(score, (int, float, str)) or not isinstance(max_score, (int, float, str)):
            return None
        try:
            score_value = float(score)
            max_value = float(max_score)
        except (TypeError, ValueError):
            return None
        if max_value <= 0:
            return None
        return max(0.0, min(1.0, score_value / max_value))

    @staticmethod
    def _opt_str(value: object) -> str | None:
        return value if isinstance(value, str) and value.strip() else None

    @staticmethod
    def _signal(value: object) -> SignalLevel | None:
        if isinstance(value, str) and value in _SIGNAL_LEVELS:
            return cast(SignalLevel, value)
        return None

    @staticmethod
    def _evidence_refs(item: JsonObject) -> list[str]:
        """Narrow ``item['evidence_refs']`` to a list of strings; ``[]`` if not a list."""
        raw = item.get("evidence_refs")
        if not isinstance(raw, list):
            return []
        return [str(ref) for ref in raw if isinstance(ref, str)]
