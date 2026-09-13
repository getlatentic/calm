"""Builds the per-objective/per-step generation units a condition profile allows.

Separate from request-level assembly (policy, lesson context): this is where
per-unit evidence, figures and assessment content get scoped and gated, which
changes for different reasons than the request envelope around it does.
"""

from __future__ import annotations

from app.domains.artefacts.types.lesson_plan.drafting.domain.instructional_events import (
    instructional_events,
)
from app.domains.artefacts.types.lesson_plan.drafting.domain.note_figures import figures_in_text
from app.domains.experiments.study_pack.evidence_text import (
    _block_text,
    _drawings_as_references,
    question_as_asked,
    without_review_markup,
)
from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    SourceEvidenceItem,
    StepActivityView,
    StudyPackBlock,
    StudyPackGenerationUnit,
)
from app.domains.expert_content.application.excerpt_resolver import reference_record_id
from app.shared.session_plan_view import (
    LessonPlanObjectiveView,
    SessionPlanStepView,
    SessionPlanView,
)

CORE_STEP_KIND = "core"

# What the model calls the source it is grounding in. Each unit carries exactly ONE
# evidence item — the step's whole note — so the label only has to name the thing, not
# disambiguate between things. It was the step title until the pages were read: she writes
# a bare "STEP 1:" and runs the narration on, so the label said "Step 1" — a planning
# label, which the artefact spec forbids surfacing, naming nothing about the content.
EVIDENCE_LABEL = "the lesson note"


class GenerationUnitBuilder:
    """Converts (lesson plan + condition profile [+ learner state]) into generation units.

    ``figures`` decides how her drawings reach the model. "reference" replaces the
    drawing source with a pointer and the measurements written on it; "source"
    passes the TikZ through. TikZ is not an opaque asset — it is a readable
    description a model can interpret, and on a construction lesson it IS the
    method: `t3-w06`'s 90-degree step has no written procedure at all, only a
    drawing whose coordinates specify the whole construction.
    """

    def __init__(self, *, figures: str = "reference") -> None:
        self.figures = figures

    def build(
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
        assessment_points = self._assessment_points(plan)
        return [
            self._step_unit(
                step,
                profile,
                objective_text,
                self._step_evidence(step, profile) or evidence,
                learner_states,
                assessment_points,
                position,
            )
            for position, step in enumerate(self._core_steps(plan), start=1)
        ]

    @staticmethod
    def _core_steps(plan: SessionPlanView) -> list[SessionPlanStepView]:
        return [step for step in plan.steps if step.step_kind == CORE_STEP_KIND]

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

        The teacher's note travels on the step and is deliberately withheld from the
        generator, so C1 sees structure without content. Under a scoped retrieval policy
        it re-enters here the only way a source legitimately can: as cited evidence for
        the one step it belongs to. Nothing is fetched or invented — this is her
        writing, scoped by construction.
        """
        if not profile.retrieval.enabled or profile.retrieval.evidence_scope not in {
            "objective",
            "step",
            "unit",
        }:
            return []
        # ONE item per step, carrying the whole note, rather than one per block: a
        # single source leaves the model nothing to disambiguate between, so a split
        # would add citation bookkeeping without adding information.
        #
        # ``note`` is the note VERBATIM — prose, worked examples, and figures as TikZ.
        # The typed ``blocks`` rendering is the fallback for generated plans, which
        # have no verbatim note; for field plans it is a lossy parse (it shredded her
        # note into a schema it never had, and synthesised an explanation block from
        # the plan narration to satisfy that schema — 29-75% of two lessons' "note"
        # evidence was plan narration).
        note = (step.note or "").strip() or "\n\n".join(
            filter(None, (_block_text(block) for block in step.blocks))
        )
        if not note:
            return []
        # The ref is what the model cites, so it must read as a thing rather than a
        # record key: packs have printed "*Source:* step-t3w09-03" to a learner.
        # The step id stays on the unit for joins; only this label is shown.
        readable = without_review_markup(note)
        excerpt = (
            readable
            if self.figures == "source"
            else _drawings_as_references(readable, step.step_id)
        )
        return [SourceEvidenceItem(source_ref=EVIDENCE_LABEL, excerpt=excerpt)]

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
        if not profile.retrieval.provides_evidence:
            return []
        excerpts = source_excerpts or {}
        # A literal cap: a policy allowing zero items gets zero, so the number
        # the profile declares is the number the model can see. Falling back to
        # the whole reference list turned the tightest cap into no cap at all.
        limit = profile.retrieval.max_evidence_items_per_unit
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
        """Carry the step's grounded figures into the unit — evidence conditions only.

        Figures are source-derived, so they ride the same retrieval gate as source
        evidence: they appear only where the note/textbook does, never in the
        no-evidence ablation baseline. Two origins, both reused verbatim rather than
        re-fetched or re-captioned: image figures the lesson-plan path embedded as
        captioned ``visual`` blocks, and drawings lifted from the teacher's verbatim
        note (her TikZ, with her caption). Without the lift, packs point at figures
        they do not contain — "as shown", "look at the picture" — because the model
        reads her drawings in the evidence but can attach nothing to the section.
        """
        if not profile.retrieval.provides_evidence:
            return []
        figures: list[StudyPackBlock] = [
            StudyPackBlock(
                block_id=str(figure["id"]),
                block_type="visual",
                lesson_objective_id=objective_id,
                variant="diagram_tikz",
                figure_ref=figure.get("figure_ref"),
                caption=figure.get("caption"),
                source_tikz=str(figure["source_tikz"]),
            )
            for figure in figures_in_text(step.note or "", step.step_id)
        ]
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
        assessment_points: dict[str, list[str]],
        position: int,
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
            current_step=position if context.include_lesson_sequence else None,
            instructional_events=(
                list(instructional_events(step.activities))
                if context.include_instructional_events
                else []
            ),
            student_tasks=(self._student_tasks(step) if context.include_student_tasks else []),
            activities=(
                [StepActivityView.model_validate(item) for item in step.activities]
                if context.include_teacher_student_activities
                else []
            ),
            assessment_points=(
                assessment_points.get(objective_id, []) if context.include_assessment_points else []
            ),
            source_evidence=evidence,
            source_figures=self._step_figures(step, profile, objective_id),
            objective_learner_state=learner_states.get(objective_id),
        )

    @staticmethod
    def _student_tasks(step: SessionPlanStepView) -> list[str]:
        """The tasks her plan sets the learner inside this step, as statements.

        Her Student Activity questions are written into the Presentation, which NOUN
        lists as a lesson-plan component, so they are plan evidence — that a task is
        mathematical does not make it note content. The answer never travels, and she
        wrote none for these in any lesson.
        """
        return [
            question_as_asked(question)
            for block in step.blocks
            if isinstance(block, dict) and block.get("type") == "practice"
            if (question := str(block.get("question") or "").strip())
        ]

    @staticmethod
    def _assessment_points(plan: SessionPlanView) -> dict[str, list[str]]:
        """Her evaluation questions, keyed by the objective each one assesses.

        The Evaluation step is PLAN content (Modified NERDC: it is a step of the
        plan, not part of the note), so plan-context conditions are entitled to
        it — before this, no unit carried it and the plan condition invented its
        own idea of what students would be asked.

        The question, never its answer. She wrote no answer to any evaluation
        question in any lesson; where a ``PracticeBlock`` carries one it was
        computed downstream, so sending it puts solved mathematics into the
        condition defined as the plan without the note — and unevenly, since only
        one of the five lessons had them. See C1-DEFINITION.md: a learner-directed
        task is plan evidence, the mathematics that answers it is not.
        """
        points: dict[str, list[str]] = {}
        for step in plan.steps:
            if step.step_kind != "evaluation":
                continue
            for block in step.blocks:
                if not isinstance(block, dict):
                    continue
                question = str(block.get("question") or "").strip()
                objective_id = str(block.get("lesson_objective_id") or "").strip()
                if not question or not objective_id:
                    continue
                points.setdefault(objective_id, []).append(question_as_asked(question))
        return points
