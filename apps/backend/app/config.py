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
class AppConfig:
    """Top-level non-secret application config."""

    # DSPy / LLM model id used across the app (the API key is a secret, in env).
    dspy_model: str = "openrouter/openai/gpt-oss-120b"
    lesson_plan: LessonPlanConfig = field(default_factory=LessonPlanConfig)
    # Persist every LLM call to the generation_events table (replay log). Enables
    # replaying offline generation during the presentation (cutting live latency)
    # and serves as additional research data. Replaces mlflow's tracking role.
    replay_logging: bool = True


CONFIG = AppConfig()
