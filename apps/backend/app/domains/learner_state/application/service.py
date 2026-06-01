from __future__ import annotations

from collections.abc import Mapping

from app.domains.learner_state.domain.models import (
    ConfidenceLevel,
    DifficultyLevel,
    LearnerCurriculumProfile,
    LearnerPreferences,
    LearnerState,
    ObjectiveLearnerState,
    band_for_mastery,
)
from app.shared.json_types import JsonObject

MASTERED_STEP_IDS_KEY = "mastered_step_ids"
# Either key may carry the per-objective diagnostic evidence list.
OBJECTIVE_RESULT_KEYS = ("objective_states", "objectives", "objective_results")

_CONFIDENCE_VALUES: frozenset[str] = frozenset({"low", "medium", "high"})
_DIFFICULTY_VALUES: frozenset[str] = frozenset({"low", "medium", "high"})


class LearnerStateService:
    """Builds the objective-indexed learner state from diagnostic evidence.

    Each lesson objective gets one ``ObjectiveLearnerState`` whose band is derived
    from a 0..1 mastery score (thresholds in ``band_for_mastery``). The legacy
    ``mastered_step_ids`` signal is still parsed for backward compatibility but is
    superseded by ``objective_states``.

    Expected diagnostic ``results_json`` shape (any of OBJECTIVE_RESULT_KEYS):

        {
          "objectives": [
            {
              "lesson_objective_id": "lop01",
              "score": 2, "max_score": 4,          # or "mastery_score": 0.5
              "misconception_code": "place-value", # optional
              "misconception_description": "...",  # optional
              "confidence": "low",                 # optional low|medium|high
              "perceived_difficulty": "high",      # optional low|medium|high
              "evidence_refs": ["item-3", "item-7"] # optional
            },
            ...
          ]
        }
    """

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
            objective_states=self._objective_states(diagnostic_results),
            mastered_step_ids=self._mastered_step_ids(diagnostic_results),
        )

    def _objective_states(
        self,
        diagnostic_results: JsonObject | None,
    ) -> list[ObjectiveLearnerState]:
        if not isinstance(diagnostic_results, Mapping):
            return []
        raw_objectives = self._objective_rows(diagnostic_results)
        states: list[ObjectiveLearnerState] = []
        for row in raw_objectives:
            if not isinstance(row, Mapping):
                continue
            state = self._objective_state_from_row(row)
            if state is not None:
                states.append(state)
        return states

    def _objective_rows(self, diagnostic_results: Mapping[str, object]) -> list[object]:
        for key in OBJECTIVE_RESULT_KEYS:
            value = diagnostic_results.get(key)
            if isinstance(value, list):
                return list(value)
        return []

    def _objective_state_from_row(
        self,
        row: Mapping[str, object],
    ) -> ObjectiveLearnerState | None:
        lesson_objective_id = str(row.get("lesson_objective_id") or "").strip()
        if not lesson_objective_id:
            return None
        mastery = self._mastery_score(row)
        # No mastery signal -> default to reinforce (the neutral, target band).
        band = band_for_mastery(mastery) if mastery is not None else "reinforce"
        return ObjectiveLearnerState(
            lesson_objective_id=lesson_objective_id,
            mastery_score=mastery,
            band=band,
            misconception_code=self._optional_str(row.get("misconception_code")),
            misconception_description=self._optional_str(row.get("misconception_description")),
            confidence=self._enum_value(row.get("confidence"), _CONFIDENCE_VALUES),  # type: ignore[arg-type]
            perceived_difficulty=self._enum_value(
                row.get("perceived_difficulty"), _DIFFICULTY_VALUES
            ),  # type: ignore[arg-type]
            evidence_refs=self._string_list(row.get("evidence_refs")),
        )

    def _mastery_score(self, row: Mapping[str, object]) -> float | None:
        explicit = row.get("mastery_score")
        if isinstance(explicit, (int, float)):
            return self._clamp_unit(float(explicit))
        score = row.get("score")
        max_score = row.get("max_score")
        has_ratio = (
            isinstance(score, (int, float))
            and isinstance(max_score, (int, float))
            and max_score > 0
        )
        if has_ratio:
            return self._clamp_unit(float(score) / float(max_score))  # type: ignore[arg-type]
        return None

    @staticmethod
    def _clamp_unit(value: float) -> float:
        return max(0.0, min(1.0, value))

    @staticmethod
    def _optional_str(value: object) -> str | None:
        text = str(value or "").strip()
        return text or None

    @staticmethod
    def _enum_value(
        value: object,
        allowed: frozenset[str],
    ) -> ConfidenceLevel | DifficultyLevel | None:
        text = str(value or "").strip().lower()
        return text if text in allowed else None  # type: ignore[return-value]

    @staticmethod
    def _string_list(value: object) -> list[str]:
        if not isinstance(value, list):
            return []
        return [str(item).strip() for item in value if str(item).strip()]

    def _mastered_step_ids(self, diagnostic_results: JsonObject | None) -> list[str]:
        if not isinstance(diagnostic_results, Mapping):
            return []
        raw_step_ids = diagnostic_results.get(MASTERED_STEP_IDS_KEY, [])
        if not isinstance(raw_step_ids, list):
            return []
        return [step_id for step_id in raw_step_ids if isinstance(step_id, str) and step_id]
