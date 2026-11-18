"""The lesson-plan generator this backend runs: the core's, with this backend's model."""

from __future__ import annotations

from functools import lru_cache

import dspy
from calm.lesson_plan.validation.validator_service import SessionPlanValidatorService
from calm_dspy.lesson_plan.generation import DspyStatusLogger, LessonGenerationService

from app.config import CONFIG
from app.infra.dspy_lm import active_model_name, build_dspy_lm


def _progress_log() -> DspyStatusLogger | None:
    """The progress log ``configure_dspy`` installed; it also counts the model calls."""
    callbacks = getattr(dspy.settings, "callbacks", None) or []
    return next((c for c in callbacks if isinstance(c, DspyStatusLogger)), None)


@lru_cache(maxsize=1)
def get_lesson_generation_service() -> LessonGenerationService:
    return LessonGenerationService(
        lm=build_dspy_lm(),
        settings=CONFIG.lesson_plan.generation,
        model_name=active_model_name(),
        status=_progress_log(),
    )


@lru_cache(maxsize=1)
def get_session_plan_validator() -> SessionPlanValidatorService:
    return SessionPlanValidatorService()
