"""Builds a condition-filtered generation request from a teacher-confirmed plan.

eval-plan §18-19. This is where C0-C3 become real: the builder reads the
``ConditionProfile`` and constructs *only* the context that condition allows —
bare objectives for C0, full lesson-step context for C1+, scoped textbook
evidence for C2+. The DSPy module then generates from whatever it is handed.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import (
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SessionSignals,
    SourceEvidenceItem,
    StudyPackBlock,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
)
from app.domains.expert_content.application.excerpt_resolver import reference_record_id
from app.shared.session_plan_view import (
    LessonPlanObjectiveView,
    SessionPlanStepView,
    SessionPlanView,
)

CORE_STEP_KIND = "core"


def _block_text(block: Mapping[str, Any]) -> str:
    """All the prose a lesson-plan block carries, whatever its type.

    A worked example keeps its working in ``steps[].content``, NOT in ``content`` — so
    reading only the latter passes the problem statement and silently drops every
    solution. On `t3-w02` that reduced ten worked perimeter examples to ten one-line
    questions.
    """
    parts = [
        str(block.get(key) or "") for key in ("content", "problem", "question", "final_answer")
    ]
    steps = block.get("steps")
    if isinstance(steps, list):
        parts.extend(str(entry.get("content") or "") for entry in steps if isinstance(entry, dict))
    return "\n\n".join(part.strip() for part in parts if part and part.strip())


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
    ) -> StudyPackGenerationRequest:
        """Build a base-pack generation request (no learner state)."""
        return StudyPackGenerationRequest(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            profile=profile,
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(session_plan),
            units=self._build_units(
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
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(session_plan),
            units=self._build_units(
                plan=session_plan,
                profile=profile,
                learner_states=learner_states,
                source_excerpts=source_excerpts,
            ),
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            session_signals=session_signals,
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
            parts.append("Ground every claim in the provided source evidence.")
            if profile.retrieval.require_source_refs:
                # WHERE the citation goes is the whole point. Every block already has a
                # structured ``source_refs`` list and the model fills it reliably; left
                # unsaid, it ALSO writes the marker into the prose, and that copy reaches
                # the rater. Since C0 and C1 carry no markers at all, one surviving
                # "REF-1" identifies the condition at a glance and the blinding is gone.
                parts.append(
                    "Record each evidence item you use in that block's source_refs field. "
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

    def _build_units(
        self,
        *,
        plan: SessionPlanView,
        profile: ConditionProfile,
        learner_states: dict[str, ObjectiveLearnerState],
        source_excerpts: dict[str, str] | None = None,
    ) -> list[StudyPackGenerationUnit]:
        evidence = self._source_evidence(plan, profile, source_excerpts)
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
            self._step_unit(
                step,
                profile,
                objective_text,
                self._step_evidence(step, profile) or evidence,
                learner_states,
            )
            for step in plan.steps
            if step.step_kind == CORE_STEP_KIND
        ]

    def _step_evidence(
        self,
        step: SessionPlanStepView,
        profile: ConditionProfile,
    ) -> list[SourceEvidenceItem]:
        """The step's OWN lesson-plan content, as scoped evidence for that step.

        ``evidence_scope`` promised per-unit scoping and delivered none: every unit got
        one list built from ``plan.references``, truncated to
        ``max_evidence_items_per_unit`` across the WHOLE plan. A four-step lesson with a
        three-item cap therefore fed steps 1-3's sources to step 4 and dropped step 4's
        own — while a lesson whose references carry no record id got citation labels
        instead of passages, which is no grounding at all.

        The teacher's note already travels on the step as ``blocks`` and is deliberately
        withheld from the generator, so C1 sees structure without content. Under a scoped
        retrieval policy it re-enters here the only way a source legitimately can: as
        cited evidence for the one step it belongs to. Nothing is fetched or invented —
        this is her writing, scoped by construction, and the block id makes each citation
        self-describing in the audit pack.
        """
        if not profile.retrieval.enabled or profile.retrieval.evidence_scope not in {
            "objective",
            "step",
            "unit",
        }:
            return []
        # ONE item per step, carrying the whole note section, rather than one per block.
        # ``max_evidence_items_per_unit`` is 3 — sized for textbook passages — and a step
        # is not three blocks: `t3-w02`'s perimeter step has eleven, so a per-block split
        # would silently pass three and drop eight of her ten worked examples. A single
        # source per unit also leaves the model nothing to disambiguate between, so its
        # citation carries no information that an inline marker could add.
        note = "\n\n".join(filter(None, (_block_text(block) for block in step.blocks)))
        if not note.strip():
            return []
        return [SourceEvidenceItem(source_ref=step.step_id, excerpt=note, title=step.title)]

    def _source_evidence(
        self,
        plan: SessionPlanView,
        profile: ConditionProfile,
        source_excerpts: dict[str, str] | None = None,
    ) -> list[SourceEvidenceItem]:
        """Evidence items with REAL passages where the citation's record resolves.

        A plan reference is a citation string ending in a record id; the
        resolved excerpt is the textbook passage itself. Without a resolution
        (legacy callers, missing records) the citation string remains the
        excerpt — the model is then grounding in a label, which is exactly why
        callers with DB access should resolve.
        """
        if not profile.retrieval.enabled:
            return []
        excerpts = source_excerpts or {}
        limit = profile.retrieval.max_evidence_items_per_unit or len(plan.references)
        items: list[SourceEvidenceItem] = []
        for index, reference in enumerate(plan.references[:limit], start=1):
            if not reference:
                continue
            record_id = reference_record_id(reference)
            passage = excerpts.get(record_id) if record_id else None
            items.append(
                SourceEvidenceItem(
                    source_ref=f"REF-{index}",
                    excerpt=passage or reference,
                    title=reference if passage else None,
                )
            )
        return items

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
