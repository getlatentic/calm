from __future__ import annotations

import logging
from collections.abc import Awaitable
from datetime import datetime, timezone
from typing import Protocol, cast

from pydantic import TypeAdapter, ValidationError

from app.domains.artefacts.core.domain.base import ArtefactBuilder
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    ContentBlock,
    ExplanationBlock,
    PracticeBlock,
    WorkedExampleBlock,
)
from app.domains.artefacts.types.post_class_review_pack.application.item_writer import (
    DspyReviewPackItemWriter,
    ReviewPackRenderContext,
)
from app.domains.artefacts.types.post_class_review_pack.application.misconception_seeder import (
    ReviewPackMisconceptionSeeder,
)
from app.domains.artefacts.types.post_class_review_pack.application.section_personaliser import (
    BaseSectionContext,
    StudyPackSectionPersonaliser,
)
from app.domains.artefacts.types.post_class_review_pack.domain.types import (
    SelectedReviewPackStep,
)
from app.domains.artefacts.types.post_class_review_pack.schemas import (
    ClassLevelPostClassReviewPackPlan,
    LearnerLevelPostClassReviewPackPlan,
    PostClassReviewPack,
    ReviewPackLearnerContext,
    ReviewPackLessonContext,
    ReviewPackStep,
    ReviewPackStepPlan,
)
from app.domains.artefacts.types.post_class_review_pack.validation import (
    validate_review_pack_manifest,
)
from app.domains.learner_state.domain.models import LearnerState, ObjectiveLearnerState
from app.domains.learner_state.domain.personalisation_policy import (
    policy_for_objective_state,
)
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import (
    LessonPlanObjectiveView,
    SessionPlanStepView,
    SessionPlanView,
)
from app.shared.step_types import instructional_type_for, pack_step_type_for

POST_CLASS_REVIEW_PACK_POLICY = "phase-3-post-class-review-pack"
CORE_STEP_KIND = "core"
EVALUATION_STEP_KIND = "evaluation"
REVIEW_PACK_BLOCK_ADAPTER = TypeAdapter(ContentBlock)


class ReviewPackBlockWriter(Protocol):
    def write_items(
        self,
        step: SessionPlanStepView,
        lesson_objective: LessonPlanObjectiveView | None,
        context: ReviewPackRenderContext,
        learner_context: ReviewPackLearnerContext | None = None,
    ) -> Awaitable[list[JsonObject]]: ...


class PostClassReviewPackBuilder(
    ArtefactBuilder[
        ClassLevelPostClassReviewPackPlan,
        LearnerLevelPostClassReviewPackPlan,
        PostClassReviewPack,
    ]
):
    artefact_type = ArtefactType.POST_CLASS_REVIEW_PACK

    def __init__(
        self,
        block_writer: ReviewPackBlockWriter | None = None,
        misconception_seeder: ReviewPackMisconceptionSeeder | None = None,
        section_personaliser: StudyPackSectionPersonaliser | None = None,
    ) -> None:
        self.block_writer = block_writer or DspyReviewPackItemWriter()
        self.misconception_seeder = misconception_seeder or ReviewPackMisconceptionSeeder()
        # P1 personaliser is created lazily (it constructs a dspy.LM); only built
        # the first time a section actually carries an objective state to adapt.
        self._section_personaliser = section_personaliser
        self.logger = logging.getLogger(__name__)

    def _personaliser(self) -> StudyPackSectionPersonaliser:
        if self._section_personaliser is None:
            self._section_personaliser = StudyPackSectionPersonaliser()
        return self._section_personaliser

    def build_class_level_plan(
        self,
        *,
        artefact_plan_id: str,
        plan_version_id: str,
        session_plan: SessionPlanView,
    ) -> ClassLevelPostClassReviewPackPlan:
        lesson_objectives = self._lesson_objective_index(session_plan)
        steps = [
            self._default_step_plan(
                source_step=source_step,
                lesson_objective=lesson_objectives.get(source_step.lesson_objective_id or ""),
            )
            for source_step in session_plan.steps
            if source_step.step_kind in {CORE_STEP_KIND, EVALUATION_STEP_KIND}
        ]
        if not steps:
            raise ValueError("session_plan_missing_steps")

        return ClassLevelPostClassReviewPackPlan(
            artefact_plan_id=artefact_plan_id,
            plan_version_id=plan_version_id,
            created_at=datetime.now(timezone.utc),
            policy=POST_CLASS_REVIEW_PACK_POLICY,
            lesson_context=self._lesson_context(session_plan),
            lesson_objective_ids=self._lesson_objective_ids(session_plan),
            steps=steps,
        )

    def build_learner_level_plan(
        self,
        *,
        artefact_plan_id: str,
        class_level_plan: ClassLevelPostClassReviewPackPlan,
        learner_state: LearnerState,
    ) -> LearnerLevelPostClassReviewPackPlan:
        adapted_steps = self._adapt_steps(
            steps=class_level_plan.steps,
            learner_state=learner_state,
        )
        return LearnerLevelPostClassReviewPackPlan(
            artefact_plan_id=artefact_plan_id,
            plan_version_id=class_level_plan.plan_version_id,
            created_at=datetime.now(timezone.utc),
            policy=class_level_plan.policy,
            lesson_context=class_level_plan.lesson_context,
            lesson_objective_ids=list(class_level_plan.lesson_objective_ids),
            steps=adapted_steps,
            learner_context=ReviewPackLearnerContext(
                student_id=learner_state.student_id,
                diagnostic_id=learner_state.diagnostic_id,
                field_of_study=learner_state.curriculum_profile.field_of_study,
                trade_subject=learner_state.curriculum_profile.trade_subject,
                field_core_subjects=learner_state.curriculum_profile.field_core_subjects,
                language_level=learner_state.preferences.language_level,
                pace_preference=learner_state.preferences.pace_preference,
                time_budget_minutes=learner_state.preferences.time_budget_minutes,
            ),
        )

    async def render_artefact(
        self,
        *,
        artefact_id: str,
        artefact_scope: ArtefactScope,
        plan_version_id: str,
        plan: ClassLevelPostClassReviewPackPlan | LearnerLevelPostClassReviewPackPlan,
        job_id: str | None,
    ) -> PostClassReviewPack:
        learner_context = (
            plan.learner_context if isinstance(plan, LearnerLevelPostClassReviewPackPlan) else None
        )
        item_context = self._item_context(
            lesson_context=plan.lesson_context,
            learner_context=learner_context,
        )
        rendered_steps = [
            await self._render_step(
                plan_version_id=plan_version_id,
                job_id=job_id,
                step_plan=step_plan,
                lesson_context=plan.lesson_context,
                item_context=item_context,
                learner_context=learner_context,
            )
            for step_plan in plan.steps
            if step_plan.status != "skip"
        ]

        manifest = PostClassReviewPack.model_validate(
            {
                "artefact_id": artefact_id,
                "scope": artefact_scope,
                "plan_version_id": plan_version_id,
                "created_at": datetime.now(timezone.utc),
                "subject": plan.lesson_context.subject,
                "track": plan.lesson_context.track,
                "grade": plan.lesson_context.grade,
                "term": plan.lesson_context.term,
                "week": plan.lesson_context.week,
                "topic": plan.lesson_context.topic,
                "subtopic": plan.lesson_context.subtopic,
                "curriculum_objectives": plan.lesson_context.curriculum_objectives,
                "lesson_plan_objectives": plan.lesson_context.lesson_plan_objectives,
                "misconceptions": plan.lesson_context.misconceptions,
                "steps": rendered_steps,
                "metadata": {
                    "artefact_builder": "post_class_review_pack",
                    "job_id": job_id,
                },
                "student_id": learner_context.student_id if learner_context else None,
                "artefact_plan_id": (
                    plan.artefact_plan_id if artefact_scope == ArtefactScope.LEARNER_LEVEL else None
                ),
                "theme": plan.lesson_context.theme,
                "entry_behaviour": list(plan.lesson_context.entry_behaviour),
                "instructional_materials": list(plan.lesson_context.instructional_materials),
                "references": list(plan.lesson_context.references),
            }
        )
        errors = validate_review_pack_manifest(manifest.to_json_object())
        if errors:
            raise ValueError(f"pack_manifest_invalid: {errors}")
        return manifest

    def parse_plan(
        self,
        payload: object,
        *,
        scope: ArtefactScope,
    ) -> ClassLevelPostClassReviewPackPlan | LearnerLevelPostClassReviewPackPlan:
        model = (
            LearnerLevelPostClassReviewPackPlan
            if scope == ArtefactScope.LEARNER_LEVEL
            else ClassLevelPostClassReviewPackPlan
        )
        if not isinstance(payload, dict):
            raise ValueError("artefact_plan_invalid")
        try:
            return model.model_validate(payload)
        except ValidationError as exc:
            raise ValueError("artefact_plan_invalid") from exc

    def parse_manifest(self, payload: object) -> PostClassReviewPack:
        if not isinstance(payload, dict):
            raise ValueError("artefact_manifest_invalid")
        try:
            return PostClassReviewPack.model_validate(payload)
        except ValidationError as exc:
            raise ValueError("artefact_manifest_invalid") from exc

    def _lesson_context(self, session_plan: SessionPlanView) -> ReviewPackLessonContext:
        return ReviewPackLessonContext(
            subject=session_plan.subject,
            track=session_plan.track,
            grade=session_plan.grade,
            term=session_plan.term,
            week=session_plan.week,
            topic=session_plan.topic,
            subtopic=session_plan.subtopic,
            theme=session_plan.theme,
            entry_behaviour=list(session_plan.entry_behaviour),
            instructional_materials=list(session_plan.instructional_materials),
            references=list(session_plan.references),
            curriculum_objectives=list(session_plan.curriculum_objectives),
            lesson_plan_objectives=[
                cast(JsonObject, objective.model_dump(mode="json"))
                for objective in session_plan.lesson_plan_objectives
            ],
            misconceptions=self.misconception_seeder.seed(session_plan),
        )

    def _lesson_objective_ids(self, session_plan: SessionPlanView) -> list[str]:
        lesson_objective_ids = [
            objective.lesson_objective_id
            for objective in session_plan.lesson_plan_objectives
            if objective.lesson_objective_id
        ]
        if not lesson_objective_ids:
            raise ValueError("session_plan_missing_lesson_plan_objectives")
        return lesson_objective_ids

    def _lesson_objective_index(
        self,
        session_plan: SessionPlanView,
    ) -> dict[str, LessonPlanObjectiveView]:
        return {
            objective.lesson_objective_id: objective
            for objective in session_plan.lesson_plan_objectives
            if objective.lesson_objective_id
        }

    def _default_step_plan(
        self,
        *,
        source_step: SessionPlanStepView,
        lesson_objective: LessonPlanObjectiveView | None,
    ) -> ReviewPackStepPlan:
        if source_step.step_kind == CORE_STEP_KIND and lesson_objective is None:
            raise ValueError("session_plan_core_step_missing_lesson_objective")
        return ReviewPackStepPlan(
            step_id=source_step.step_id,
            step_kind="evaluation" if source_step.step_kind == EVALUATION_STEP_KIND else "core",
            instructional_type=instructional_type_for(
                step_kind=source_step.step_kind,
                instructional_type=source_step.instructional_type,
            ),
            kc_type=source_step.kc_type,
            lesson_objective_id=source_step.lesson_objective_id,
            title=source_step.title,
            content=source_step.content,
            estimated_minutes=self._positive_minutes(source_step.estimated_minutes),
            mode=source_step.mode,
            teacher_activities=source_step.teacher_activities,
            student_activities=source_step.student_activities,
            type=pack_step_type_for(
                step_kind=source_step.step_kind,
                instructional_type=source_step.instructional_type,
            ),
            status="review" if source_step.step_kind == EVALUATION_STEP_KIND else "core",
        )

    def _adapt_steps(
        self,
        *,
        steps: list[ReviewPackStepPlan],
        learner_state: LearnerState,
    ) -> list[ReviewPackStepPlan]:
        # Objective-indexed personalisation (docs/learner-state-plan.md §6): when
        # per-objective state is available, every objective is PRESERVED — sections
        # are adapted by band, never skipped. Falls back to the legacy
        # mastered_step_ids skipping only when no objective state exists.
        if learner_state.objective_states:
            adapted_steps = [
                self._adapt_step_for_objective_state(step, learner_state) for step in steps
            ]
        else:
            mastered_step_ids = set(learner_state.mastered_step_ids)
            adapted_steps = [
                step.model_copy(
                    update={"status": self._legacy_step_status(step, mastered_step_ids)}
                )
                for step in steps
            ]
        self._apply_pace_preference(
            adapted_steps,
            learner_state.preferences.pace_preference,
        )
        self._apply_time_budget(
            adapted_steps,
            learner_state.preferences.time_budget_minutes,
        )
        return adapted_steps

    def _adapt_step_for_objective_state(
        self,
        step: ReviewPackStepPlan,
        learner_state: LearnerState,
    ) -> ReviewPackStepPlan:
        if step.step_kind == "evaluation":
            return step.model_copy(update={"status": "review"})
        objective_state = (
            learner_state.objective_state_for(step.lesson_objective_id)
            if step.lesson_objective_id
            else None
        )
        if objective_state is None:
            # Objective has no diagnostic evidence -> keep the base section as-is.
            return step.model_copy(update={"status": "core"})
        policy = policy_for_objective_state(objective_state)
        return step.model_copy(
            update={
                "status": "core",
                "objective_band": objective_state.band,
                "personalisation_policy": policy.model_dump(mode="json"),
                "objective_state": objective_state.model_dump(mode="json"),
            }
        )

    def _legacy_step_status(
        self,
        step: ReviewPackStepPlan,
        mastered_step_ids: set[str],
    ) -> str:
        if step.step_kind == "evaluation":
            return "review"
        if step.step_id in mastered_step_ids:
            return "skip"
        return "core"

    def _apply_pace_preference(
        self,
        steps: list[ReviewPackStepPlan],
        pace_preference: str | None,
    ) -> None:
        if pace_preference == "slow":
            self._scale_step_minutes(steps, multiplier=1.2)
        elif pace_preference == "fast":
            self._scale_step_minutes(steps, multiplier=0.8)

    def _apply_time_budget(
        self,
        steps: list[ReviewPackStepPlan],
        time_budget_minutes: int | None,
    ) -> None:
        if time_budget_minutes is None or time_budget_minutes <= 0:
            return
        total_minutes = sum(step.estimated_minutes or 0 for step in steps)
        if total_minutes <= 0:
            return
        self._scale_step_minutes(
            steps,
            multiplier=time_budget_minutes / total_minutes,
        )

    def _scale_step_minutes(
        self,
        steps: list[ReviewPackStepPlan],
        *,
        multiplier: float,
    ) -> None:
        for step in steps:
            if step.estimated_minutes is None:
                continue
            step.estimated_minutes = max(1, int(round(step.estimated_minutes * multiplier)))

    def _positive_minutes(self, minutes: int | None) -> int | None:
        if minutes is None or minutes <= 0:
            return None
        return minutes

    def _item_context(
        self,
        *,
        lesson_context: ReviewPackLessonContext,
        learner_context: ReviewPackLearnerContext | None,
    ) -> ReviewPackRenderContext:
        return ReviewPackRenderContext(
            subject=lesson_context.subject,
            grade=lesson_context.grade,
            term=lesson_context.term,
            week=lesson_context.week,
            topic=lesson_context.topic,
            subtopic=lesson_context.subtopic,
            language_level=(learner_context.language_level if learner_context else None),
            pace_preference=(learner_context.pace_preference if learner_context else None),
            time_budget_minutes=(learner_context.time_budget_minutes if learner_context else None),
        )

    async def _render_step(
        self,
        *,
        plan_version_id: str,
        job_id: str | None,
        step_plan: ReviewPackStepPlan,
        lesson_context: ReviewPackLessonContext,
        item_context: ReviewPackRenderContext,
        learner_context: ReviewPackLearnerContext | None,
    ) -> ReviewPackStep:
        source_step = self._session_plan_step(step_plan)
        lesson_objective = self._lesson_objective(lesson_context, step_plan.lesson_objective_id)
        selected_step = SelectedReviewPackStep(
            source_step=source_step,
            lesson_objective=lesson_objective,
            status=step_plan.status,
            instructional_type=step_plan.instructional_type or "explain",
            step_type=step_plan.type,
        )
        self.logger.info(
            "LLM step generation started",
            extra={
                "plan_version_id": plan_version_id,
                "job_id": job_id,
                "step_id": step_plan.step_id,
                "step_kind": step_plan.step_kind,
                "instructional_type": step_plan.instructional_type,
            },
        )
        blocks = await self.block_writer.write_items(
            source_step,
            lesson_objective,
            item_context,
            learner_context=learner_context,
        )
        self.logger.info(
            "LLM step generation completed",
            extra={
                "plan_version_id": plan_version_id,
                "job_id": job_id,
                "step_id": step_plan.step_id,
                "block_count": len(blocks),
            },
        )
        blocks = await self._personalise_blocks(
            step_plan=step_plan,
            lesson_objective=lesson_objective,
            base_blocks=blocks,
        )
        return ReviewPackStep(
            step_id=selected_step.source_step.step_id,
            step_kind=selected_step.source_step.step_kind,
            instructional_type=selected_step.instructional_type,
            type=selected_step.step_type,
            title=selected_step.source_step.title,
            estimated_minutes=selected_step.source_step.estimated_minutes,
            blocks=[REVIEW_PACK_BLOCK_ADAPTER.validate_python(block) for block in blocks],
            status=selected_step.status,
        )

    async def _personalise_blocks(
        self,
        *,
        step_plan: ReviewPackStepPlan,
        lesson_objective: LessonPlanObjectiveView | None,
        base_blocks: list[JsonObject],
    ) -> list[JsonObject]:
        """Adapt base blocks for the learner (P1) when the section carries state.

        Only runs for sections that were objective-indexed (carry an
        objective_state); P0 / class-level sections pass through unchanged. On any
        failure the personaliser returns the base blocks, so the objective is
        never dropped.
        """
        if not step_plan.objective_state or step_plan.lesson_objective_id is None:
            return base_blocks
        try:
            objective_state = ObjectiveLearnerState.model_validate(step_plan.objective_state)
        except ValidationError:
            self.logger.warning(
                "invalid_objective_state_skipping_personalisation",
                extra={"step_id": step_plan.step_id},
            )
            return base_blocks
        base_section = BaseSectionContext(
            section_id=step_plan.step_id,
            lesson_objective_id=step_plan.lesson_objective_id,
            objective_text=lesson_objective.objective_text if lesson_objective else None,
            title=step_plan.title,
            blocks=[
                cast(
                    ExplanationBlock | WorkedExampleBlock | PracticeBlock,
                    REVIEW_PACK_BLOCK_ADAPTER.validate_python(block),
                )
                for block in base_blocks
                if isinstance(block, dict) and block.get("type") != "visual"
            ],
        )
        return await self._personaliser().personalise_section(
            base_section=base_section,
            objective_state=objective_state,
        )

    def _lesson_objective(
        self,
        lesson_context: ReviewPackLessonContext,
        lesson_objective_id: str | None,
    ) -> LessonPlanObjectiveView | None:
        if lesson_objective_id is None:
            return None
        for objective in lesson_context.lesson_plan_objectives:
            if not isinstance(objective, dict):
                continue
            if objective.get("lesson_objective_id") != lesson_objective_id:
                continue
            return LessonPlanObjectiveView.model_validate(objective)
        return None

    def _session_plan_step(self, step_plan: ReviewPackStepPlan) -> SessionPlanStepView:
        return SessionPlanStepView(
            step_id=step_plan.step_id,
            step_kind=step_plan.step_kind,
            instructional_type=step_plan.instructional_type,
            kc_type=step_plan.kc_type,
            lesson_objective_id=step_plan.lesson_objective_id,
            title=step_plan.title,
            content=step_plan.content,
            estimated_minutes=step_plan.estimated_minutes,
            mode=step_plan.mode,
            teacher_activities=step_plan.teacher_activities,
            student_activities=step_plan.student_activities,
        )
