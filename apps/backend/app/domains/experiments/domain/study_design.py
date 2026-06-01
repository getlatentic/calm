"""Study design configuration (docs/version-june-2026/eval-plan-june-2026.md §8).

One configurable pipeline serves both the pilot (1 lesson, smoke/demo) and the
publication setting (12 lessons). The config declares scale + which conditions
run, so the same runner code produces 4 H1 + 8 H2 packets (pilot) or
48 H1 + 96 H2 packets (publication).
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict

from app.domains.experiments.domain.types import ConditionCode


class StudyDesignConfig(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    name: str
    lesson_count: int
    focal_learners_per_lesson: int
    target_raters_per_packet: int

    h1_conditions: tuple[ConditionCode, ...]
    h2_conditions: tuple[ConditionCode, ...]

    require_blinding: bool = True
    randomise_packet_order: bool = True

    @property
    def expected_h1_packets(self) -> int:
        return self.lesson_count * len(self.h1_conditions)

    @property
    def expected_h2_packets(self) -> int:
        return self.lesson_count * self.focal_learners_per_lesson * len(self.h2_conditions)


_H1_ALL = (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)
_H2_ALL = (ConditionCode.P0, ConditionCode.P1)


PILOT_ONE_LESSON_CONFIG = StudyDesignConfig(
    name="pilot_one_lesson",
    lesson_count=1,
    focal_learners_per_lesson=4,
    target_raters_per_packet=3,
    h1_conditions=_H1_ALL,
    h2_conditions=_H2_ALL,
)

PUBLICATION_CONFIG = StudyDesignConfig(
    name="publication_12_lesson",
    lesson_count=12,
    focal_learners_per_lesson=4,
    target_raters_per_packet=3,
    h1_conditions=_H1_ALL,
    h2_conditions=_H2_ALL,
)

STUDY_DESIGN_CONFIGS: dict[str, StudyDesignConfig] = {
    PILOT_ONE_LESSON_CONFIG.name: PILOT_ONE_LESSON_CONFIG,
    PUBLICATION_CONFIG.name: PUBLICATION_CONFIG,
}
