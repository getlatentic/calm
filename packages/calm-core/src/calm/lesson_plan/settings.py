"""What a lesson-plan generation is run with, apart from its model."""

from __future__ import annotations

from pathlib import Path

from pydantic import BaseModel, ConfigDict


class LessonPlanSettings(BaseModel):
    """The tunables of one lesson-plan generator."""

    model_config = ConfigDict(frozen=True)

    final_writer_mode: str = "chain_of_thought"
    evidence_selection_strategy: str = "cached"
    #: Attempts of the refine loop both layers share; each is fed the last one's faults.
    max_refine_attempts: int = 3
    #: Where the planning infrastructure computed per subtopic is cached.
    infrastructure_cache_dir: Path = Path(".calm") / "lesson-plan-infrastructure"
    #: One markdown log per generation, for reading it back; ``None`` writes none.
    diagnostics_dir: Path | None = None
    # The no-linkage layer loads the GEPA-optimized program. On the no-linkage JSS1 maths
    # stratum (n=3) the cleaned artifact was 3/3 clean against 2/3 for the baseline, and
    # added worked examples and gradual release on 3/3 against 1/3, at comparable cost.
    # The raw artifact's grounded "worksheet" hallucination was removed first.
    use_optimized_program: bool = True
    #: ``None`` loads the no-linkage-safe artifact shipped in ``calm.lesson_plan.dspy.optimized``.
    optimized_program_path: str | None = None
