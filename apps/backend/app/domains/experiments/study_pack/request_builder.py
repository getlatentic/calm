"""Builds a condition-filtered generation request from a teacher-confirmed plan.

eval-plan §18-19. This is where C0-C3 become real: the builder reads the
``ConditionProfile`` and constructs *only* the context that condition allows —
bare objectives for C0, full lesson-step context for C1+, scoped textbook
evidence for C2+. The DSPy module then generates from whatever it is handed.
"""

from __future__ import annotations

from app.domains.experiments.study_pack.evidence_index import EvidenceIndex, build_evidence_index
from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import (
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SessionSignals,
    StudyPackBlock,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
)
from app.shared.session_plan_view import (
    LessonPlanObjectiveView,
    SessionPlanStepView,
    SessionPlanView,
)

CORE_STEP_KIND = "core"


def _outline_entry(index: int, step: SessionPlanStepView) -> str:
    """One numbered outline line: what happens at this point in the lesson."""
    label = (step.title or "").strip() or step.step_kind.replace("_", " ").title()
    return f"{index}. {label}"


def _plan_outline(plan: SessionPlanView) -> list[str]:
    """Every step's title in plan order — the lesson's shape, without its content.

    Titles only. The step being written carries its own prose; the surrounding
    steps contribute organisation, not extra teaching material.
    """
    return [_outline_entry(index, step) for index, step in enumerate(plan.steps, start=1)]


def _outline_positions(plan: SessionPlanView) -> dict[str, int]:
    """step_id -> its 1-based place in the outline."""
    return {step.step_id: index for index, step in enumerate(plan.steps, start=1)}


class StudyPackConditionRequestBuilder:
    """Converts (lesson plan + condition profile [+ learner state]) into a request."""

    def build_h1_request(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        source_excerpts: dict[str, str] | None = None,
        objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
    ) -> StudyPackGenerationRequest:
        """Build a base-pack generation request (no learner state)."""
        return StudyPackGenerationRequest(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            profile=profile,
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(session_plan, profile),
            units=self._build_units(
                plan=session_plan,
                profile=profile,
                learner_states={},
                source_excerpts=source_excerpts,
                objective_record_links=objective_record_links,
            ),
        )

    def build_h2_request(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        base_pack_id: str,
        focal_learner_id: str,
        learner_states: dict[str, ObjectiveLearnerState],
        profile: ConditionProfile,
        session_signals: SessionSignals | None = None,
        source_excerpts: dict[str, str] | None = None,
        objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
    ) -> StudyPackGenerationRequest:
        """Build a personalisation request carrying the focal learner's state."""
        return StudyPackGenerationRequest(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            profile=profile,
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(session_plan, profile),
            units=self._build_units(
                plan=session_plan,
                profile=profile,
                learner_states=learner_states,
                source_excerpts=source_excerpts,
                objective_record_links=objective_record_links,
            ),
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            session_signals=session_signals,
        )

    def _build_lesson_context(
        self, plan: SessionPlanView, profile: ConditionProfile
    ) -> LessonContextForGeneration:
        """The lesson-wide context, filtered by the condition's context policy.

        A condition that does not declare the global context gets an empty
        shell rather than the plan's values: the policy is the source of truth
        for what reaches the model, so every declared slice is gated here.
        """
        context = profile.context
        outline = _plan_outline(plan) if context.include_lesson_plan_outline else []
        objectives = (
            [
                objective.objective_text
                for objective in plan.lesson_plan_objectives
                if objective.objective_text
            ]
            if context.include_lesson_objectives
            else []
        )
        if not context.include_global_lesson_context:
            return LessonContextForGeneration(
                subject="",
                grade_level="",
                topic="",
                lesson_objectives=objectives,
                lesson_plan_outline=outline,
            )
        return LessonContextForGeneration(
            subject=plan.subject or "",
            grade_level=plan.grade or "",
            topic=plan.topic or "",
            subtopic=plan.subtopic,
            term=plan.term,
            week=plan.week,
            curriculum_scope=plan.theme,
            lesson_objectives=objectives,
            lesson_plan_outline=outline,
        )

    def _build_policy(self, profile: ConditionProfile) -> GenerationPolicyContext:
        # The policy serializes into the prompt — only actionable rules go in.
        # Hypothesis/condition labels and the personalisation mode stay on the
        # profile + condition-run row: per LM call the mode is a constant
        # ("objective_indexed" on every personalise call, "none" on every
        # generate call), so it tells the model nothing — the behavioural
        # instructions live in the signature docstring + instruction_summary.
        return GenerationPolicyContext(
            require_source_refs=profile.retrieval.require_source_refs,
            use_only_provided_sources=profile.retrieval.use_only_provided_sources,
            preserve_lesson_objective=profile.personalisation.preserve_base_objectives,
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
        if profile.personalisation.adapts_to_learner_state:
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
        source_excerpts: dict[str, str] | None = None,
        objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
    ) -> list[StudyPackGenerationUnit]:
        evidence = build_evidence_index(
            plan,
            profile,
            source_excerpts=source_excerpts,
            objective_record_links=objective_record_links,
        )
        if profile.context.generation_unit == "objective":
            return [
                self._objective_unit(objective, evidence, learner_states)
                for objective in plan.lesson_plan_objectives
            ]
        objective_text = {
            objective.lesson_objective_id: objective.objective_text
            for objective in plan.lesson_plan_objectives
        }
        positions = _outline_positions(plan) if profile.context.include_lesson_plan_outline else {}
        return [
            self._step_unit(step, profile, objective_text, evidence, learner_states, positions)
            for step in plan.steps
            if step.step_kind == CORE_STEP_KIND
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
        if not profile.retrieval.provides_evidence:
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
        evidence: EvidenceIndex,
        learner_states: dict[str, ObjectiveLearnerState],
    ) -> StudyPackGenerationUnit:
        return StudyPackGenerationUnit(
            unit_id=f"objective:{objective.lesson_objective_id}",
            lesson_objective_id=objective.lesson_objective_id,
            objective_text=objective.objective_text or "",
            source_evidence=evidence.for_objective(objective.lesson_objective_id),
            objective_learner_state=learner_states.get(objective.lesson_objective_id),
        )

    def _step_unit(
        self,
        step: SessionPlanStepView,
        profile: ConditionProfile,
        objective_text: dict[str, str | None],
        evidence: EvidenceIndex,
        learner_states: dict[str, ObjectiveLearnerState],
        positions: dict[str, int],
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
            step_position=positions.get(step.step_id),
            step_count=len(positions) or None,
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
            source_evidence=evidence.for_objective(objective_id),
            source_figures=self._step_figures(step, profile, objective_id),
            objective_learner_state=learner_states.get(objective_id),
        )
