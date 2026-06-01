"""Global application config (non-secret tunables).

Secrets stay in the environment (API keys, DB credentials — litellm reads
OPENROUTER_API_KEY from env, DB creds via app/db/config.py). Everything else —
model name, generation modes, loop bounds, paths — lives here in code so the
environment stays small and config is discoverable in one place.

Import the singleton `CONFIG`; do not read these values from `os.getenv`.
"""

from __future__ import annotations

import os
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
class MlflowConfig:
    """MLflow tracking tunables.

    `enabled` gates the import-time tracking-URI + autolog setup in app.main. It
    defaults to False so the app (and the test suite) start without a running
    MLflow server; set MLFLOW_ENABLED=1 in the environment to turn it on for an
    experiment session where the server is up on `tracking_uri`.
    """

    enabled: bool = False
    tracking_uri: str = "http://127.0.0.1:5000"
    experiment_name: str = "DSPy"


def _env_flag(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class ReproducibilityConfig:
    """Versions stamped into the replayable production log (eval-plan §23).

    Bump these when the prompt set or the textbook corpus changes so a replay can
    detect it would not reproduce a historical artefact. Kept in code (not env) so
    every run is stamped consistently and the version is discoverable here.
    """

    prompt_version: str = "2026-06-01"
    corpus_version: str = "jss1-math-2026-05"


def cors_allowed_origins() -> list[str]:
    """CORS allowed origins (deployment-dependent -> env).

    Set CORS_ALLOWED_ORIGINS to a comma-separated list in deployment; defaults to
    the local dev frontend. Deployment-varying like the DB/Redis URLs, so it lives
    in the environment rather than CONFIG.
    """
    raw = os.getenv("CORS_ALLOWED_ORIGINS")
    if raw:
        return [origin.strip() for origin in raw.split(",") if origin.strip()]
    return ["http://localhost:3000", "http://127.0.0.1:3000"]


def cors_allow_origin_regex() -> str:
    """CORS origin regex (deployment-dependent -> env, defaults to local dev)."""
    return os.getenv("CORS_ALLOW_ORIGIN_REGEX") or r"http://localhost:\d+"


@dataclass(frozen=True)
class AppConfig:
    """Top-level non-secret application config."""

    # DSPy / LLM model id used across the app (the API key is a secret, in env).
    dspy_model: str = "openrouter/openai/gpt-oss-120b"
    # Disable litellm usage telemetry (stable app behaviour; set into the env that
    # litellm reads, at import time, from this single source of truth).
    litellm_telemetry: bool = False
    lesson_plan: LessonPlanConfig = field(default_factory=LessonPlanConfig)
    reproducibility: ReproducibilityConfig = field(default_factory=ReproducibilityConfig)
    mlflow: MlflowConfig = field(
        default_factory=lambda: MlflowConfig(enabled=_env_flag("MLFLOW_ENABLED", False))
    )


CONFIG = AppConfig()
