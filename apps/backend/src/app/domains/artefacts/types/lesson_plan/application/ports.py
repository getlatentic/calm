from __future__ import annotations

from typing import Protocol

from calm.json_types import JsonObject
from calm.lesson_plan.generation.types import (
    GeneratedLessonPlan,
)
from calm.lesson_plan.validation.validator_service import (
    SessionPlanValidationResult,
)
from calm.specification.specification import ArtefactSpec


class LessonPlanGeneratorPort(Protocol):
    async def generate(
        self,
        session_context: JsonObject,
        curriculum_context: JsonObject,
        reference_context: list[JsonObject],
        evidence_selection_strategy: str | None = None,
        grounding_mode: str = "manual_linkage",
        curated_objectives: list[JsonObject] | None = None,
        brief: ArtefactSpec | None = None,
    ) -> GeneratedLessonPlan: ...


class SessionPlanValidatorPort(Protocol):
    def validate(
        self,
        session_plan: JsonObject,
        session_context: JsonObject,
    ) -> SessionPlanValidationResult: ...
