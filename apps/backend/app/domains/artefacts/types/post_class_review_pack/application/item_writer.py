from __future__ import annotations

import logging
import uuid
from copy import deepcopy
from dataclasses import dataclass
from typing import cast

import dspy
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from app.config import CONFIG
from app.domains.artefacts.types.lesson_plan.drafting.domain.normalizers import clean_latex
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    ContentBlock,
)
from app.domains.artefacts.types.post_class_review_pack.application.lenient_blocks import (
    LenientBlock,
    normalize_lenient_blocks,
)
from app.domains.artefacts.types.post_class_review_pack.schemas import ReviewPackLearnerContext
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import LessonPlanObjectiveView, SessionPlanStepView

CONTENT_BLOCK_ADAPTER = TypeAdapter(ContentBlock)


@dataclass(frozen=True)
class ReviewPackRenderContext:
    subject: str | None
    grade: str | None
    term: str | None
    week: int | None
    topic: str | None
    subtopic: str | None
    language_level: str | None
    pace_preference: str | None
    time_budget_minutes: int | None


class ReviewPackItemOutput(BaseModel):
    # Lenient, type-discriminated blocks (extra LLM fields ignored) so a stray key
    # the model emits — e.g. a 'title' on an explanation — does not invalidate the
    # whole step and silently fall back to ungenerated source content. Normalised
    # into canonical strict ContentBlocks downstream (see lenient_blocks).
    model_config = ConfigDict(extra="ignore")

    items: list[LenientBlock] = Field(
        default_factory=list,
        description=(
            "Structured learner-facing content blocks. "
            "Use explanation, worked_example, or practice blocks only."
        ),
    )


class ReviewPackStepContext(BaseModel):
    step_id: str
    step_kind: str
    instructional_type: str | None
    title: str | None
    content: str | None
    estimated_minutes: int | None
    mode: str | None = None
    teacher_activities: list[str] | None = None
    student_activities: list[str] | None = None


class ReviewPackObjectiveContext(BaseModel):
    lesson_objective_id: str | None = None
    objective_text: str | None = None
    curriculum_objective_id: str | None = None


class LessonConstraints(BaseModel):
    subject: str | None = None
    grade: str | None = None
    term: str | None = None
    week: int | None = None
    topic: str | None = None
    subtopic: str | None = None
    language_level: str | None = None
    pace_preference: str | None = None
    time_budget_minutes: int | None = None


class LearnerProfileContext(BaseModel):
    field_of_study: str | None = None
    trade_subject: str | None = None
    field_core_subjects: list[str] | None = None
    language_level: str | None = None
    pace_preference: str | None = None
    time_budget_minutes: int | None = None


class GenerateReviewPackItemsSignature(dspy.Signature):
    """Generate learner-facing review-pack blocks for one lesson step."""

    step_context: ReviewPackStepContext = dspy.InputField(desc="Details of the lesson step.")
    lesson_objective: ReviewPackObjectiveContext = dspy.InputField(
        desc="Objective tied to the step.",
        default=ReviewPackObjectiveContext(),
    )
    constraints: LessonConstraints = dspy.InputField(desc="Curriculum and pacing constraints.")
    learner_profile: LearnerProfileContext = dspy.InputField(
        desc="Learner-specific adaptation context.",
        default=LearnerProfileContext(),
    )
    output: ReviewPackItemOutput = dspy.OutputField(
        desc="Structured learner-facing content blocks."
    )


class DspyReviewPackItemWriter:
    """Writes learner-ready review-pack blocks for a single rendered step."""

    def __init__(self) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
        self.predict = dspy.ChainOfThought(GenerateReviewPackItemsSignature)
        self.logger = logging.getLogger(__name__)

    async def write_items(
        self,
        step: SessionPlanStepView,
        lesson_objective: LessonPlanObjectiveView | None,
        context: ReviewPackRenderContext,
        learner_context: ReviewPackLearnerContext | None = None,
    ) -> list[JsonObject]:
        try:
            with dspy.settings.context(lm=self.lm):
                result = await self.predict.acall(
                    step_context=self._step_context(step),
                    lesson_objective=self._lesson_objective_context(lesson_objective),
                    constraints=LessonConstraints.model_validate(context.__dict__),
                    learner_profile=self._learner_profile(learner_context),
                )
            normalized = self._normalize_items(result.output, title=step.title)
            if normalized:
                return normalized
        except Exception:
            self.logger.exception(
                "review_pack_item_writer_invalid_output",
                extra={"step_id": step.step_id},
            )

        return self._fallback_items(step=step, title=step.title)

    def _step_context(self, step: SessionPlanStepView) -> ReviewPackStepContext:
        return ReviewPackStepContext(
            step_id=step.step_id,
            step_kind=step.step_kind,
            instructional_type=step.instructional_type,
            title=step.title,
            content=step.content,
            estimated_minutes=step.estimated_minutes,
            mode=step.mode,
            teacher_activities=step.teacher_activities,
            student_activities=step.student_activities,
        )

    def _lesson_objective_context(
        self,
        lesson_objective: LessonPlanObjectiveView | None,
    ) -> ReviewPackObjectiveContext:
        if lesson_objective is None:
            return ReviewPackObjectiveContext()
        return ReviewPackObjectiveContext(
            lesson_objective_id=lesson_objective.lesson_objective_id,
            objective_text=lesson_objective.objective_text,
            curriculum_objective_id=lesson_objective.curriculum_objective_id,
        )

    def _learner_profile(
        self,
        learner_context: ReviewPackLearnerContext | None,
    ) -> LearnerProfileContext:
        if learner_context is None:
            return LearnerProfileContext()
        return LearnerProfileContext(
            field_of_study=learner_context.field_of_study,
            trade_subject=learner_context.trade_subject,
            field_core_subjects=learner_context.field_core_subjects,
            language_level=learner_context.language_level,
            pace_preference=learner_context.pace_preference,
            time_budget_minutes=learner_context.time_budget_minutes,
        )

    def _normalize_items(
        self,
        output: ReviewPackItemOutput,
        *,
        title: str | None,
    ) -> list[JsonObject]:
        item_payloads = normalize_lenient_blocks(output.items)
        return self._normalize_payload_items(item_payloads, title=title)

    def _fallback_items(self, *, step: SessionPlanStepView, title: str | None) -> list[JsonObject]:
        source_blocks: list[JsonObject] = []
        for raw_block in step.blocks:
            validated = CONTENT_BLOCK_ADAPTER.validate_python(raw_block)
            source_blocks.append(cast(JsonObject, validated.model_dump(mode="json")))
        if source_blocks:
            return self._normalize_payload_items(source_blocks, title=title)

        explanation_text = step.content or title or "Review this step carefully."
        return self._normalize_payload_items(
            [
                {
                    "id": self._new_item_id("EXPL"),
                    "type": "explanation",
                    "content": explanation_text,
                }
            ],
            title=title,
        )

    def _normalize_payload_items(
        self,
        item_payloads: list[JsonObject],
        *,
        title: str | None,
    ) -> list[JsonObject]:
        normalized_items: list[JsonObject] = []
        for index, item_payload in enumerate(item_payloads):
            normalized_payload = deepcopy(item_payload)
            self._clean_generated_strings(normalized_payload)
            block_type = str(normalized_payload.get("type") or "ITEM")
            normalized_payload["id"] = normalized_payload.get("id") or self._new_item_id(
                block_type[:4].upper()
            )
            normalized_items.append(normalized_payload)
        return normalized_items

    def _clean_generated_strings(self, item_payload: JsonObject) -> None:
        for field_name in (
            "content",
            "markdown",
            "question",
            "answer",
            "problem",
            "final_answer",
        ):
            value = item_payload.get(field_name)
            if isinstance(value, str):
                item_payload[field_name] = self._clean_latex(value)

        raw_steps = item_payload.get("steps")
        if not isinstance(raw_steps, list):
            return
        for raw_step in raw_steps:
            if isinstance(raw_step, dict):
                content = raw_step.get("content")
                if isinstance(content, str):
                    raw_step["content"] = self._clean_latex(content)

    def _new_item_id(self, prefix: str) -> str:
        return f"{prefix}-{uuid.uuid4().hex}"

    def _clean_latex(self, text: str) -> str:
        # Reuse the lesson-plan LaTeX normaliser so study-pack content renders the
        # same way: \(...\) -> $...$, \[...\] -> $$, repaired array environments,
        # rather than leaking raw \text{}/\times into the rendered pack.
        return clean_latex(text)
