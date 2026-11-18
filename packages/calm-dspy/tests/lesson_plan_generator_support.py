"""A lesson-plan generator for tests: a model that is never called, and folders in tmp."""

from __future__ import annotations

from pathlib import Path

import dspy
from calm.lesson_plan.settings import LessonPlanSettings

from calm_dspy.lesson_plan.generation import LessonGenerationService


def stub_generator(tmp_path: Path, **settings: object) -> LessonGenerationService:
    return LessonGenerationService(
        lm=dspy.LM("openai/stub-model"),
        settings=LessonPlanSettings.model_validate(
            {
                "infrastructure_cache_dir": tmp_path / "cache",
                "diagnostics_dir": tmp_path,
                **settings,
            }
        ),
    )
