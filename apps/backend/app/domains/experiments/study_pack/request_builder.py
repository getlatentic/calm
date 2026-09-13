"""Builds a condition-filtered generation request from a teacher-confirmed plan.

eval-plan §18-19. This is where C0-C3 become real: the builder reads the
``ConditionProfile`` and constructs *only* the context that condition allows —
bare objectives for C0, full lesson-step context for C1+, scoped textbook
evidence for C2+. The DSPy module then generates from whatever it is handed.

Per-unit evidence/figure assembly lives in ``generation_units``; note/question
text sanitization lives in ``evidence_text``; the artefact's audience and
curriculum framing lives in ``revision_pack_spec``. This module's own concern is
narrower: turning a condition profile's flags into the policy and lesson-context
an LM call receives, for either a base-pack generation or a personalisation run.
"""

from __future__ import annotations

from app.domains.experiments.study_pack.generation_units import GenerationUnitBuilder
from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import (
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SessionSignals,
    StudyPackGenerationRequest,
)
from app.domains.experiments.study_pack.revision_pack_spec import revision_pack_spec
from app.shared.session_plan_view import SessionPlanView


class StudyPackConditionRequestBuilder:
    """Converts (lesson plan + condition profile [+ learner state]) into a request."""

    def __init__(self, *, figures: str = "reference") -> None:
        self.figures = figures
        self._units = GenerationUnitBuilder(figures=figures)

    def build_h1_request(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        source_excerpts: dict[str, str] | None = None,
    ) -> StudyPackGenerationRequest:
        """Build a base-pack generation request (no learner state)."""
        return StudyPackGenerationRequest(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            profile=profile,
            artefact_spec=revision_pack_spec(session_plan.grade or ""),
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(session_plan, profile),
            units=self._units.build(
                plan=session_plan,
                profile=profile,
                learner_states={},
                source_excerpts=source_excerpts,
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
    ) -> StudyPackGenerationRequest:
        """Build a personalisation request carrying the focal learner's state."""
        return StudyPackGenerationRequest(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            profile=profile,
            artefact_spec=revision_pack_spec(session_plan.grade or ""),
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(session_plan, profile),
            units=self._units.build(
                plan=session_plan,
                profile=profile,
                learner_states=learner_states,
                source_excerpts=source_excerpts,
            ),
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            session_signals=session_signals,
        )

    def _build_lesson_context(
        self, plan: SessionPlanView, profile: ConditionProfile
    ) -> LessonContextForGeneration:
        context = profile.context
        # Every declared slice is gated here. Left ungated, a condition that
        # withholds the lesson framing or the objective list would receive both
        # anyway, and the persisted profile would say otherwise.
        globals_allowed = context.include_global_lesson_context
        return LessonContextForGeneration(
            subject=plan.subject or "" if globals_allowed else "",
            grade_level=plan.grade or "" if globals_allowed else "",
            topic=plan.topic or "" if globals_allowed else "",
            subtopic=plan.subtopic if globals_allowed else None,
            term=plan.term if globals_allowed else None,
            week=plan.week if globals_allowed else None,
            curriculum_scope=plan.theme if globals_allowed else None,
            lesson_objectives=(
                [
                    objective.objective_text
                    for objective in plan.lesson_plan_objectives
                    if objective.objective_text
                ]
                if context.include_lesson_objectives
                else []
            ),
            entry_behaviour=(
                [item for item in plan.entry_behaviour if item]
                if context.include_entry_behaviour
                else []
            ),
            instructional_materials=(
                [item for item in plan.instructional_materials if item]
                if context.include_materials
                else []
            ),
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
        # One sentence for every no-evidence condition. It used to branch — "from the
        # lesson objective only" for C0 against "from the provided lesson-plan step
        # context" for C1 — which is a task difference between the two arms of H1a's
        # comparison. It never reached the runs, because the signature they use carries
        # no ``policy`` field, but the packed generator does carry one and would have
        # restored the asymmetry the moment anyone ran C0/C1 through it.
        parts: list[str] = ["Generate the section from the context supplied for this unit."]
        if profile.retrieval.enabled:
            parts.append(
                "Ground every claim in the provided source evidence — the teacher's own "
                "lesson note for this step, exactly as she wrote it. Where the note "
                "draws a figure as LaTeX/TikZ code, that code IS the drawing. The "
                "note's figures are attached to your section automatically: refer to "
                "them by their fig-NN labels when they help, never paste drawing code "
                "into learner text, and never mention any picture that has no label."
            )
            if profile.retrieval.require_source_refs:
                # WHERE the citation goes is the whole point. Every block already has a
                # structured ``source_refs`` list and the model fills it reliably; left
                # unsaid, it ALSO writes the marker into the prose, and that copy reaches
                # the rater. Since C0 and C1 carry no markers at all, one surviving
                # "REF-1" identifies the condition at a glance and the blinding is gone.
                parts.append(
                    "Never write a source marker, reference number or citation in the "
                    "block text itself — the text must read as prose to a student."
                )
            if profile.retrieval.use_only_provided_sources:
                parts.append("Use only the provided evidence; do not invent sources.")
        if profile.personalisation.adapts_to_learner_state:
            parts.append(
                "Adapt the base section to the learner state while preserving the objective."
            )
        return " ".join(parts)
