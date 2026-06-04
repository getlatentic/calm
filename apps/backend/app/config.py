"""Global application config (non-secret tunables).

Secrets stay in the environment (API keys, DB credentials — litellm reads
OPENROUTER_API_KEY from env, DB creds via app/db/config.py). Everything else —
model name, generation modes, loop bounds, paths — lives here in code so the
environment stays small and config is discoverable in one place.

Import the singleton `CONFIG`; do not read these values from `os.getenv`.
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class LessonPlanConfig:
    """Lesson-plan generation tunables."""

    final_writer_mode: str = "chain_of_thought"
    evidence_selection_strategy: str = "cached"
    # Bounded in-loop self-correction (refine) attempts, shared by both layers.
    max_refine_attempts: int = 3
    # None -> the diagnostic writer's default location.
    diagnostics_dir: str | None = None
    # Observability toggles (were LESSON_PLAN_DSPY_STATUS / LESSON_PLAN_RLM_VERBOSE).
    dspy_status_logging: bool = True
    rlm_verbose: bool = True
    # No-linkage (monolithic) layer: load the GEPA-optimized program instead of
    # the default un-optimized one. Enabled after manual review on the no-linkage
    # JSS1-maths stratum (n=3): the *cleaned* GEPA artifact is 3/3 clean (vs 2/3
    # baseline) and adds worked-examples + gradual release on 3/3 (vs 1/3) at
    # comparable cost. The raw GEPA artifact's grounded "worksheet" hallucination
    # was removed first (see whole_lesson_gepa_nolinkage.json). Expert eval is the
    # final arbiter; flip back to False to compare against baseline.
    use_optimized_program: bool = True
    # None -> the no-linkage-safe artifact bundled next to the monolithic module
    # (infrastructure/dspy/optimized/whole_lesson_gepa_nolinkage.json).
    optimized_program_path: str | None = None


@dataclass(frozen=True)
class ResearchDefaultsConfig:
    """Default lesson context for the synthetic experiment harness.

    The teacher-in-the-loop synthetic flow starts by selecting the lesson context
    (school · term · subject · class · subtopic). These values are the canonical
    default a researcher seeds with — deliberately a *third-term* subtopic, so the
    demo exercises a post-foundational topic. Change the default subtopic here.
    """

    grade: str = "JSS1"
    subject: str = "Mathematics"
    term: str = "Third Term"
    subtopic: str = "Area of regular plane shapes such as: squares, rectangles, parallelogram, etc."


@dataclass(frozen=True)
class AppConfig:
    """Top-level non-secret application config."""

    # DSPy / LLM model id used across the app (the API key is a secret, in env).
    dspy_model: str = "openrouter/openai/gpt-oss-120b"
    # Display name of the single source textbook the corpus was ingested from.
    # Shown to expert raters as the source of grounded references (the internal
    # per-block ids like ``ch01-b029`` are collapsed away on the rater worksheet).
    # Set this to the real published title.
    textbook_name: str = "JSS1 Mathematics Textbook"
    lesson_plan: LessonPlanConfig = field(default_factory=LessonPlanConfig)
    # Default lesson context the synthetic harness starts from (a 3rd-term subtopic).
    research_defaults: ResearchDefaultsConfig = field(default_factory=ResearchDefaultsConfig)
    # Persist every LLM call to the generation_events table (replay log). Enables
    # replaying offline generation during the presentation (cutting live latency)
    # and serves as additional research data. Replaces mlflow's tracking role.
    replay_logging: bool = True


CONFIG = AppConfig()
