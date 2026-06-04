"""Builds a condition-filtered generation request from a teacher-confirmed plan.

eval-plan §18-19. This is where C0-C3 become real: the builder reads the
``ConditionProfile`` and constructs *only* the context that condition allows —
bare objectives for C0, full lesson-step context for C1+, scoped textbook
evidence for C2+. The DSPy module then generates from whatever it is handed.
"""

from __future__ import annotations

from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import (
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SourceEvidenceItem,
    StudyPackBlock,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
)
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import (
    LessonPlanObjectiveView,
    SessionPlanStepView,
    SessionPlanView,
)

CORE_STEP_KIND = "core"


class StudyPackConditionRequestBuilder:
    """Converts (lesson plan + condition profile [+ learner state]) into a request."""

    def build_h1_request(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: JsonObject,
        profile: ConditionProfile,
    ) -> StudyPackGenerationRequest:
        """Build a base-pack generation request (no learner state)."""
        plan = SessionPlanView.model_validate(session_plan)
        return StudyPackGenerationRequest(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            profile=profile,
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(plan),
            units=self._build_units(plan=plan, profile=profile, learner_states={}),
        )

    def build_h2_request(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: JsonObject,
        base_pack_id: str,
        focal_learner_id: str,
        learner_states: dict[str, ObjectiveLearnerState],
        profile: ConditionProfile,
    ) -> StudyPackGenerationRequest:
        """Build a personalisation request carrying the focal learner's state."""
        plan = SessionPlanView.model_validate(session_plan)
        return StudyPackGenerationRequest(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            profile=profile,
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(plan),
            units=self._build_units(plan=plan, profile=profile, learner_states=learner_states),
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
        )

    def _build_lesson_context(self, plan: SessionPlanView) -> LessonContextForGeneration:
        return LessonContextForGeneration(
            subject=plan.subject or "",
            grade_level=plan.grade or "",
            topic=plan.topic or "",
            subtopic=plan.subtopic,
            term=plan.term,
            week=plan.week,
            curriculum_scope=plan.theme,
            lesson_objectives=[
                objective.objective_text
                for objective in plan.lesson_plan_objectives
                if objective.objective_text
            ],
        )

    def _build_policy(self, profile: ConditionProfile) -> GenerationPolicyContext:
        return GenerationPolicyContext(
            hypothesis=profile.hypothesis,
            condition_code=profile.condition_code,
            require_source_refs=profile.retrieval.require_source_refs,
            use_only_provided_sources=profile.retrieval.use_only_provided_sources,
            preserve_lesson_objective=profile.personalisation.preserve_base_objectives,
            personalisation_mode=profile.personalisation.mode,
            instruction_summary=self._instruction_summary(profile),
        )

    def _instruction_summary(self, profile: ConditionProfile) -> str:
        parts: list[str] = []
        if profile.context.generation_unit == "objective":
            parts.append("Generate the section from the lesson objective only.")
        else:
            parts.append("Generate the section from the provided lesson-plan step context.")
        if profile.retrieval.enabled:
            parts.append("Ground every claim in the provided textbook evidence.")
            if profile.retrieval.require_source_refs:
                parts.append("Cite the source_ref of each evidence item you use.")
            if profile.retrieval.use_only_provided_sources:
                parts.append("Use only the provided evidence; do not invent sources.")
        if profile.personalisation.mode == "objective_indexed":
            parts.append(
                "Adapt the base section to the learner state while preserving the objective."
            )
        return " ".join(parts)

    def _build_units(
        self,
        *,
        plan: SessionPlanView,
        profile: ConditionProfile,
        learner_states: dict[str, ObjectiveLearnerState],
    ) -> list[StudyPackGenerationUnit]:
        evidence = self._source_evidence(plan, profile)
        if profile.context.generation_unit == "objective":
            return [
                self._objective_unit(objective, evidence, learner_states)
                for objective in plan.lesson_plan_objectives
            ]
        objective_text = {
            objective.lesson_objective_id: objective.objective_text
            for objective in plan.lesson_plan_objectives
        }
        return [
            self._step_unit(step, profile, objective_text, evidence, learner_states)
            for step in plan.steps
            if step.step_kind == CORE_STEP_KIND
        ]

    def _source_evidence(
        self, plan: SessionPlanView, profile: ConditionProfile
    ) -> list[SourceEvidenceItem]:
        if not profile.retrieval.enabled:
            return []
        limit = profile.retrieval.max_evidence_items_per_unit or len(plan.references)
        return [
            SourceEvidenceItem(source_ref=f"REF-{index}", excerpt=reference)
            for index, reference in enumerate(plan.references[:limit], start=1)
            if reference
        ]

    def _step_figures(
        self,
        step: SessionPlanStepView,
        profile: ConditionProfile,
        objective_id: str,
    ) -> list[StudyPackBlock]:
        """Carry the lesson-plan step's grounded figures into the unit — C2+ only.

        Figures are textbook-derived, so they ride the same retrieval gate as source
        evidence: they appear only in textbook-grounded conditions (C2/C3/P1) and never
        in the C0/C1 ablation baseline. The lesson-plan path already embedded them as
        captioned, grounded ``visual`` blocks; we reuse those verbatim rather than
        re-fetching or re-captioning.
        """
        if not profile.retrieval.enabled:
            return []
        figures: list[StudyPackBlock] = []
        seen: set[str] = set()
        for index, block in enumerate(step.blocks):
            if not isinstance(block, dict):
                continue
            if str(block.get("type") or "").strip() != "visual":
                continue
            url = str(block.get("url") or "").strip()
            record_id = str(block.get("source_record_id") or "").strip()
            if not url or not record_id or url in seen:
                continue
            seen.add(url)
            figures.append(
                StudyPackBlock(
                    block_id=str(block.get("id") or f"{step.step_id}:fig{index}"),
                    block_type="visual",
                    lesson_objective_id=objective_id,
                    variant="image",
                    url=url,
                    caption=(str(block.get("caption") or "").strip() or None),
                    source_record_id=record_id,
                )
            )
        return figures

    def _objective_unit(
        self,
        objective: LessonPlanObjectiveView,
        evidence: list[SourceEvidenceItem],
        learner_states: dict[str, ObjectiveLearnerState],
    ) -> StudyPackGenerationUnit:
        return StudyPackGenerationUnit(
            unit_id=f"objective:{objective.lesson_objective_id}",
            lesson_objective_id=objective.lesson_objective_id,
            objective_text=objective.objective_text or "",
            source_evidence=evidence,
            objective_learner_state=learner_states.get(objective.lesson_objective_id),
        )

    def _step_unit(
        self,
        step: SessionPlanStepView,
        profile: ConditionProfile,
        objective_text: dict[str, str | None],
        evidence: list[SourceEvidenceItem],
        learner_states: dict[str, ObjectiveLearnerState],
    ) -> StudyPackGenerationUnit:
        context = profile.context
        objective_id = step.lesson_objective_id or ""
        return StudyPackGenerationUnit(
            unit_id=f"step:{step.step_id}",
            lesson_objective_id=objective_id,
            objective_text=objective_text.get(objective_id) or "",
            source_step_id=step.step_id,
            step_title=step.title if context.include_step_title else None,
            step_content=step.content if context.include_step_content else None,
            instructional_type=(
                step.instructional_type if context.include_lesson_step_structure else None
            ),
            estimated_minutes=step.estimated_minutes if context.include_timing else None,
            teacher_activities=(
                list(step.teacher_activities or [])
                if context.include_teacher_student_activities
                else []
            ),
            student_activities=(
                list(step.student_activities or [])
                if context.include_teacher_student_activities
                else []
            ),
            source_evidence=evidence,
            source_figures=self._step_figures(step, profile, objective_id),
            objective_learner_state=learner_states.get(objective_id),
        )
