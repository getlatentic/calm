"""Builds a condition-filtered generation request from a teacher-confirmed plan.

eval-plan §18-19. This is where C0-C3 become real: the builder reads the
``ConditionProfile`` and constructs *only* the context that condition allows —
bare objectives for C0, full lesson-step context for C1+, scoped textbook
evidence for C2+. The DSPy module then generates from whatever it is handed.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from typing import Any

from app.domains.artefacts.types.lesson_plan.drafting.domain.instructional_events import (
    instructional_events,
)
from app.domains.artefacts.types.lesson_plan.drafting.domain.note_figures import figures_in_text
from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.requests import (
    ArtefactSpec,
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SessionSignals,
    SourceEvidenceItem,
    StepActivityView,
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

# Grade band -> who the reader is. Parameter data, not prompt copy: a different
# cohort edits this map (or passes its own spec), never the signature.
_GRADE_AUDIENCES = {
    "JSS1": "a junior secondary student aged about 11-13",
    "JSS2": "a junior secondary student aged about 12-14",
    "JSS3": "a junior secondary student aged about 13-15",
}

# JSS is the Nigerian junior-secondary system, so the setting is already implied by the
# grade — but only to a reader who knows that. Neither model did: the critic reported
# "mathematical set" as false because it is not the phrase it expects for a geometry
# set, though it is the standard one here and the teacher's own word.
_CURRICULA = {"JSS": "the Nigerian UBE junior secondary (NERDC) mathematics curriculum"}


def learner_setting(context: LessonContextForGeneration) -> str:
    """The curriculum a section is written for, named rather than left to be inferred."""
    grade = (context.grade_level or "").strip().upper()
    curriculum = next((text for prefix, text in _CURRICULA.items() if grade.startswith(prefix)), "")
    return f"{grade or 'unstated grade'}, {curriculum}" if curriculum else grade


REVISION_PACK_SPEC_REQUIREMENTS = (
    "Speak directly to the learner about the mathematics, never about the lesson "
    "as an event: no mention of the teacher or what happened in class, no lesson "
    "step or objective labels, no mention of where any material came from.",
    "Write your own learner-facing section title; nothing in the inputs is a "
    "heading for the reader.",
    "Teach the objective inside this lesson's topic and subtopic: examples and "
    "practice must be of the kind the topic names (a lesson on algebraic "
    "expressions practises on algebraic terms, not on bare numbers).",
    "Every practice question must have its answer in the section - answers at "
    "the end, so the learner attempts first and then checks.",
    "Never refer to a picture, space, partner or answer key that is not in the pack itself.",
)


def revision_pack_spec(grade_level: str) -> ArtefactSpec:
    """The take-home revision pack brief for one grade band."""
    reader = _GRADE_AUDIENCES.get(grade_level.strip().upper(), "a secondary student")
    return ArtefactSpec(
        artefact="one section of a take-home revision pack",
        audience=f"{reader} who sat in this lesson and is revising alone at home",
        requirements=list(REVISION_PACK_SPEC_REQUIREMENTS),
    )


# Commentary the transcription marks as commentary. Structural, so removing it cannot
# be wrong — unlike guessing at prose, which is how a construction method, seven sets
# of dimensions and a lesson's circle vocabulary were deleted. An HTML comment can wrap
# a span mid-caption, which a line-prefixed markdown blockquote cannot; both are
# authored by hand, never inferred.
REVIEW_MARKUP = re.compile(r"<!--.*?-->|<aside\b[^>]*>.*?</aside>", re.DOTALL)


def without_review_markup(note: str) -> str:
    """Her note with anything marked as review commentary removed."""
    return re.sub(r"[ \t]+\n", "\n", REVIEW_MARKUP.sub("", note))


# What the model calls the source it is grounding in. Each unit carries exactly ONE
# evidence item — the step's whole note — so the label only has to name the thing, not
# disambiguate between things. It was the step title until the pages were read: she writes
# a bare "STEP 1:" and runs the narration on, so the label said "Step 1" — a planning
# label, which the artefact spec forbids surfacing, naming nothing about the content.
EVIDENCE_LABEL = "the lesson note"


# What a TikZ node renders as text on the drawing — its body, not its placement.
# Matches a standalone ``\node`` and one hung off a path, ``\draw ... node {face};``,
# which is how `t3-w04` labels the cube it defines "face", "vertex" and "edge" on.
# One level of nesting, because a measurement is written ``{$15\\,\\text{cm}$}``.
# ``node/.style={...}`` is a style declaration, not something written on the page.
_DRAWN_NODE = re.compile(r"node\b(?!\s*/)[^;{]*\{((?:[^{}]|\{[^{}]*\})*)\}")
# Markup a reader never sees: font/spacing commands and math delimiters.
_LATEX_NOISE = re.compile(
    r"\\(?:text|mathrm|textbf|small|large|quad|qquad|hspace)\b|\\[,;:!]|[$\\{}]"
)


def drawn_labels(tikz: str) -> list[str]:
    """The text her drawing carries, in the order it is drawn.

    Everything a reader sees written ON the figure: dimensions, and the words
    the lesson turns on. `t3-w02` labels seven of fourteen drawings with the
    dimensions its prose never repeats, and `t3-w04`'s cube is where "face",
    "vertex" and "edge" are shown — the three terms that lesson exists to
    define. Stripping the source deleted all of it.
    """
    seen: list[str] = []
    for body in _DRAWN_NODE.findall(tikz):
        label = " ".join(_LATEX_NOISE.sub(" ", body).split())
        # Coordinates and bare punctuation are placement, not writing.
        if not label or re.fullmatch(r"[\d.,\s\-+()]+", label) or len(label) > 40:
            continue
        if label not in seen:
            seen.append(label)
    return seen


def _drawings_as_references(note: str, step_id: str) -> str:
    """The note with each TikZ drawing replaced by a reference to its attached figure.

    The drawing source is data the model is FORBIDDEN to reproduce, and the
    figure object itself travels with the section deterministically — so the
    source in-prompt was ~20KB per drawing-heavy lesson buying nothing. What the
    drawing SAYS is kept: its label and any measurements written on it, which are
    often the only place a worked example's dimensions appear.
    """
    refs = iter(figure.get("figure_ref") for figure in figures_in_text(note, step_id))

    def reference(match: re.Match[str]) -> str:
        figure_ref = next(refs, None)
        name = f"as {figure_ref}" if figure_ref else "here, unlabelled"
        written = drawn_labels(match.group(0))
        marked = f", marked {', '.join(written)}" if written else ""
        return f"[drawing attached to this section {name}{marked}]"

    return _TIKZ_SOURCE.sub(reference, note)


_TIKZ_SOURCE = re.compile(
    r"(?:\\begin\{center\}\s*)?\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}"
    r"(?:\s*\\end\{center\})?",
    re.DOTALL,
)


def question_as_asked(question: str) -> str:
    """A question with its drawing replaced by what is written on the drawing.

    Her evaluation Q8 on `t3-w02` is "Calculate the perimeter of the figure below" plus
    286 characters of TikZ, and the question string travelled verbatim: drawing source the
    model is forbidden to reproduce, in a condition that receives no figures. It read the
    coordinates as a shape, flattened them into a list of sides, and answered 27cm for a
    figure whose perimeter is about 32cm.

    The measurements ARE the question — it cannot be answered without them — so they stay,
    while the source goes and the absence is stated rather than left for the model to
    discover. The evidence path has done this since the figure work; this is the same
    treatment on the path that carries her questions.
    """

    def replace(match: re.Match[str]) -> str:
        written = drawn_labels(match.group(0))
        marked = f", marked {', '.join(written)}" if written else ""
        return f"[the figure is not included here{marked}]"

    return re.sub(r"\s*\n+\s*", " ", _TIKZ_SOURCE.sub(replace, question)).strip()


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
    """Converts (lesson plan + condition profile [+ learner state]) into a request.

    ``figures`` decides how her drawings reach the model. "reference" replaces the
    drawing source with a pointer and the measurements written on it; "source"
    passes the TikZ through. TikZ is not an opaque asset — it is a readable
    description a model can interpret, and on a construction lesson it IS the
    method: `t3-w06`'s 90-degree step has no written procedure at all, only a
    drawing whose coordinates specify the whole construction.
    """

    def __init__(self, *, figures: str = "reference") -> None:
        self.figures = figures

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
            artefact_spec=revision_pack_spec(session_plan.grade or ""),
            policy=self._build_policy(profile),
            lesson_context=self._build_lesson_context(session_plan, profile),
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

    @staticmethod
    def _core_steps(plan: SessionPlanView) -> list[SessionPlanStepView]:
        return [step for step in plan.steps if step.step_kind == CORE_STEP_KIND]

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
