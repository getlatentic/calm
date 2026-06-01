"""Study design configuration — one config drives both pilot and publication runs.

eval-plan §5, §8. The pilot mode (1 lesson) proves the workflow; publication mode
(12 lessons) yields the 48 H1 / 96 H2 packets the thesis reports. Same code, two
configs.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict

from app.domains.experiments.domain.types import ConditionCode

_H1_CONDITIONS = (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)
_H2_CONDITIONS = (ConditionCode.P0, ConditionCode.P1)


class StudyDesignConfig(BaseModel):
    """Reproducible knobs for the experiment scale and blinding."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    name: str

    lesson_count: int
    focal_learners_per_lesson: int
    target_raters_per_packet: int

    h1_conditions: tuple[ConditionCode, ...] = _H1_CONDITIONS
    h2_conditions: tuple[ConditionCode, ...] = _H2_CONDITIONS

    require_blinding: bool = True
    randomise_packet_order: bool = True

    def expected_h1_packets(self) -> int:
        """One H1 packet per lesson × C condition."""
        return self.lesson_count * len(self.h1_conditions)

    def expected_h2_packets(self) -> int:
        """One H2 packet per lesson × focal learner × P condition."""
        return self.lesson_count * self.focal_learners_per_lesson * len(self.h2_conditions)


PILOT_ONE_LESSON_CONFIG = StudyDesignConfig(
    name="pilot_one_lesson",
    lesson_count=1,
    focal_learners_per_lesson=4,
    target_raters_per_packet=3,
)

PUBLICATION_CONFIG = StudyDesignConfig(
    name="publication_12_lesson",
    lesson_count=12,
    focal_learners_per_lesson=4,
    target_raters_per_packet=3,
)

STUDY_DESIGN_CONFIGS: dict[str, StudyDesignConfig] = {
    PILOT_ONE_LESSON_CONFIG.name: PILOT_ONE_LESSON_CONFIG,
    PUBLICATION_CONFIG.name: PUBLICATION_CONFIG,
}
