"""DSPy generation for the conditioned pipeline (eval-plan §15-17).

One base-pack signature serves C0-C3 (the request already carries only the
condition-allowed context); a separate personalisation signature serves P1. P0
never calls the LLM. A repair pass lets C3/P1 re-generate against validator
feedback. The DSPy layer contains no condition logic — it generates from what the
request provides.
"""

from __future__ import annotations

import asyncio
import hashlib
import inspect
import json
import logging
from collections.abc import Sequence
from typing import cast

import dspy

from app.domains.experiments.study_pack.level_signatures import (
    LESSON_PLAN_FIELD_CONTRACT,
    signature_for,
)
from app.domains.experiments.study_pack.requests import (
    ArtefactSpec,
    DraftBlock,
    DraftPractice,
    DraftSection,
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    PracticeItem,
    RevisedSection,
    SessionSignals,
    SourceEvidenceItem,
    StudyPackBlock,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.shared.llm_text import decode_llm_json_escapes, repair_math_control_chars

logger = logging.getLogger(__name__)


# Record keys, in every spelling they take across the models that reach a
# prompt. ``assemble_section`` builds identity from the unit, so showing any of
# them buys nothing and costs a leak: packs have narrated "step-t3w09-03" and
# "lo-t3w06-02" straight into learner text.
RECORD_KEYS = (
    "unit_id",
    "source_step_id",
    "section_id",
    "block_id",
    "item_id",
    "lesson_objective_id",
    "curriculum_objective_id",
    # Not identity, but held for the same reason: provenance is applied after
    # the call from the unit, and no shape the model returns can carry a ref, so
    # showing one asks nothing and answers nothing.
    "source_refs",
)
# All a figure may show the model: its label, so the prose can point at it, and
# its caption. The drawing itself is attached deterministically afterwards.
FIGURE_PROMPT_KEYS = ("figure_ref", "caption")


def prompt_unit(unit: StudyPackGenerationUnit) -> dict:
    """The unit as the MODEL sees it: meaning only — no ids, nulls, or drawing source.

    The full unit object stays on the request for post-generation attachment;
    what serializes into the prompt drops every field with nothing in it and
    strips ``source_tikz`` from figures (the model may only cite their labels —
    the drawing itself is attached deterministically after generation).
    """
    data = unit.model_dump(exclude_none=True)
    data.pop("source_evidence", None)  # rendered separately as source_evidence input
    figures = [_prompt_figure(figure) for figure in data.get("source_figures", [])]
    data["source_figures"] = [figure for figure in figures if figure]
    return _without_record_keys(data)


def prompt_section(section: StudyPackSectionOutput) -> dict:
    """A finished section as the MODEL sees it: the writing, not the record.

    Repair and personalisation are the two calls handed a whole stored section,
    and both were handed it whole — ``"block_id": "step:step-t3w09-03:b0"`` on
    every block, the objective id twice over, and a null for each unused figure
    field. Both are denied to the generator for reasons that apply here with more
    force: ids because packs narrated them into learner text, nulls because a
    field held back must not announce itself. These are the two passes that
    rewrite prose a rater will read.

    Dropping the ids costs nothing downstream — ``assemble_section`` stamps
    identity on from the unit, so it never depended on the model echoing it.

    ``source_refs`` goes with them, for the same reason and with one of its own:
    it contradicted itself. The block said ``["REF-1"]`` while the evidence
    beside it was labelled "the lesson note".

    Figures go too, and they leave rather than move aside. Both passes answer
    with a :class:`RevisedSection`, whose blocks are the authored kinds, so a
    figure among the blocks is one the model cannot express — it echoed one back
    as ``{"caption": ..., "figure_ref": "fig-14"}`` and the repair failed to
    parse. Listing them under a sibling key only moved the echo: the model
    mirrors the shape it is shown, and returned ``figures`` at the top instead.
    Nothing here is the model's to hand back — ``_append_grounded_figures``
    attaches them from the unit whatever comes in — and the labels its prose
    cites are in that prose already, and on the unit for the pass that gets one.
    So what a section shows is exactly what it may return.
    """
    data = section.model_dump(exclude_none=True)
    data["blocks"] = [
        _without_record_keys(block)
        for block in data.get("blocks", [])
        if block.get("block_type") != "visual"
    ]
    data["practice"] = [_without_record_keys(item) for item in data.get("practice", [])]
    return _without_record_keys(data)


def prompt_state(state: ObjectiveLearnerState) -> dict:
    """The learner state as the MODEL sees it, under the same rule.

    Everything here is what the adaptation is FOR, except the objective id — the
    section's own record key arriving by a second route.
    """
    data = _without_record_keys(state.model_dump(exclude_none=True))
    data["evidence_items"] = [_with_content(item) for item in data.get("evidence_items", [])]
    return _with_content(data)


def prompt_signals(signals: SessionSignals | None) -> dict:
    """The session survey as the MODEL sees it; empty when it was never answered.

    An unanswered half rendered as ``"end_of_lesson_feeling": null``, which tells
    the model there is an affect signal and that it was withheld from this call.
    """
    return _with_content(signals.model_dump(exclude_none=True)) if signals else {}


def _prompt_figure(figure: dict) -> dict:
    return {key: value for key, value in figure.items() if key in FIGURE_PROMPT_KEYS and value}


def _without_record_keys(data: dict) -> dict:
    return _with_content({key: value for key, value in data.items() if key not in RECORD_KEYS})


def prompt_lesson(lesson: LessonContextForGeneration) -> dict:
    """The lesson as the MODEL sees it, under the same rule as the unit.

    A condition that withholds a field must not announce it: serializing the whole
    model put ``"entry_behaviour": [], "instructional_materials": []`` in front of
    C0, telling the control arm those fields exist and were left empty for it.
    """
    return _with_content(lesson.model_dump(exclude_none=True))


def prompt_evidence(evidence: list[SourceEvidenceItem]) -> list[dict]:
    """Her note as the MODEL sees it: the label and the excerpt, nothing hollow.

    Every item carried ``"title": null, "section_ref": null, "lesson_objective_id":
    null, "curriculum_objective_id": null`` — four empty catalogue fields per excerpt,
    on the two conditions whose whole claim is that they read her note.
    """
    return [_without_record_keys(item.model_dump(exclude_none=True)) for item in evidence]


def _with_content(data: dict) -> dict:
    return {key: value for key, value in data.items() if value not in ([], {}, "")}


def leveled_inputs(
    *,
    request: StudyPackGenerationRequest,
    unit: StudyPackGenerationUnit,
    signature: type[dspy.Signature],
) -> dict[str, object]:
    """Exactly what one C0-C3 call puts in front of the model.

    Named and exported so a test can render the prompt the generator sends rather than
    one it assembles itself. The jargon check did assemble its own — hand-built context,
    the raw unit where ``prompt_unit`` belongs — so it read a prompt no run produces, and
    passed while C0 was being handed the fields it is denied.
    """
    inputs: dict[str, object] = {
        "artefact_spec": request.artefact_spec,
        "lesson_context": prompt_lesson(request.lesson_context),
        "unit_context": prompt_unit(unit),
    }
    if "lesson_content" in signature.input_fields:
        inputs["lesson_content"] = prompt_evidence(unit.source_evidence)
    return inputs


def shared_inputs(
    *, request: StudyPackGenerationRequest, unit: StudyPackGenerationUnit
) -> dict[str, object]:
    """Exactly what one shared-signature C0-C3 call puts in front of the model.

    The counterpart to ``leveled_inputs``, and named for the same reason: a test
    that assembles its own inputs reads a prompt no run produces. That is not
    hypothetical here — it is how a jargon check passed while C0 was being
    handed the fields it is denied.
    """
    return {
        "artefact_spec": request.artefact_spec,
        "policy": request.policy,
        "lesson_context": prompt_lesson(request.lesson_context),
        "unit_context": prompt_unit(unit),
        "source_evidence": prompt_evidence(unit.source_evidence),
    }


def repair_inputs(
    *,
    request: StudyPackGenerationRequest,
    unit: StudyPackGenerationUnit,
    failed_section: StudyPackSectionOutput,
    issues: list[str],
) -> dict[str, object]:
    """Exactly what one repair call puts in front of the model."""
    return {
        "policy": request.policy,
        "lesson_context": prompt_lesson(request.lesson_context),
        "unit_context": prompt_unit(unit),
        "source_evidence": prompt_evidence(unit.source_evidence),
        "failed_section": prompt_section(failed_section),
        "validation_issues": issues,
    }


def personalise_inputs(
    *,
    request: StudyPackGenerationRequest,
    unit: StudyPackGenerationUnit,
    base_section: StudyPackSectionOutput,
    learner_state: ObjectiveLearnerState,
) -> dict[str, object]:
    """Exactly what one P1 call puts in front of the model.

    Named for the same reason as its three siblings, and it is the one that had
    no mapper: P1 built its inputs inline at the call site, so nothing rendered
    the prompt it actually sends and every pruning rule the other paths follow
    had been skipped here.
    """
    return {
        "personalisation_policy": request.policy,
        "lesson_context": prompt_lesson(request.lesson_context),
        "base_section": prompt_section(base_section),
        "learner_state": prompt_state(learner_state),
        "session_signals": prompt_signals(request.session_signals),
        "source_evidence": prompt_evidence(unit.source_evidence),
    }


class GenerateStudyPackSectionSignature(dspy.Signature):
    """Write one section of the artefact described in artefact_spec, for its audience.

    Everything you write speaks directly to that audience about the subject.
    Follow every requirement in artefact_spec and every rule in the policy
    exactly. Use ONLY the context given in the inputs: when source evidence is
    provided, ground every claim in it. The prose never mentions where any of
    it came from. Preserve the given lesson objective.
    """

    artefact_spec: ArtefactSpec = dspy.InputField(
        desc="What is being produced, for whom, under which requirements."
    )
    policy: GenerationPolicyContext = dspy.InputField(
        desc="The generation rules to follow exactly."
    )
    lesson_context: dict = dspy.InputField(
        desc="Subject, grade, topic, subtopic, and lesson objectives."
    )
    unit_context: dict = dspy.InputField(
        desc=(
            "What this section teaches: the lesson objective, how the lesson taught "
            "it and what it asked the learner to do, and the labels/captions of "
            "figures that will travel with the section."
        )
    )
    source_evidence: list[dict] = dspy.InputField(
        desc=(
            "What the teacher taught for this step, as she recorded it. May be "
            "empty — then do not cite any sources."
        )
    )
    section: DraftSection = dspy.OutputField(desc="The finished section, ready for its reader.")


# Same codebook as every per-level signature, appended for the same reason: what the
# generator is told about instructional events must not vary by condition.
GenerateStudyPackSectionSignature.__doc__ = (
    inspect.cleandoc(GenerateStudyPackSectionSignature.__doc__ or "") + LESSON_PLAN_FIELD_CONTRACT
)


class RepairStudyPackSectionSignature(dspy.Signature):
    """Repair a study-pack section that failed deterministic validation.

    Make the SMALLEST edit that fixes exactly the issues listed in
    validation_issues: delete or rewrite only the offending text and keep every
    other sentence and block exactly as it is, in the same order. Keep the same
    lesson objective. When an issue quotes a phrase, that phrase must not appear
    in the repaired section. Never add new claims about where content came from.
    """

    policy: GenerationPolicyContext = dspy.InputField()
    lesson_context: dict = dspy.InputField()
    unit_context: dict = dspy.InputField(
        desc="The lesson objective this section teaches, and how the lesson taught it."
    )
    source_evidence: list[dict] = dspy.InputField()
    failed_section: dict = dspy.InputField(
        desc=(
            "The section to fix. Return it with the smallest possible edit. Its "
            "figures are attached separately and are not shown or returned here."
        )
    )
    validation_issues: list[str] = dspy.InputField(
        desc=(
            "The exact problems to fix; any phrase quoted here must NOT appear "
            "in the repaired section."
        )
    )
    repaired_section: RevisedSection = dspy.OutputField(
        desc="The same section with only the offending text changed."
    )


class PersonaliseStudyPackSectionSignature(dspy.Signature):
    """Personalise an approved base study-pack section for one focal learner.

    The lesson objective MUST be preserved — adapt HOW it is taught, never what
    is taught. Read the learner_state as follows:

    - mastery_band prescribes the depth of adaptation. "remediate": re-teach
      with full step-by-step explanations, a required worked example, easier
      practice, generous hints, full feedback. "reinforce": consolidate with
      moderate explanation, practice at the lesson's target difficulty,
      optional hints, standard feedback. "extend": minimal re-explanation,
      stretch practice above target difficulty, concise feedback.
    - mastery states how the learner actually performed on this objective's
      diagnostic questions. The totals are often small, so treat it as coarse
      evidence, not a precise measurement.
    - confidence and perceived_difficulty are the learner's own survey
      answers. Low confidence or high perceived difficulty -> more worked
      support and hints; high confidence with strong mastery -> less
      redundancy, more challenge.
    - evidence_items are the questions the learner missed, with the option
      they chose. Use them to target the SPECIFIC misconception shown: address
      why the chosen option is tempting but wrong, phrased gently and
      impersonally — say "a common slip here is ...", NEVER "you chose ..." or
      any reference to the learner's own test answers.
    - session_signals are the learner's survey answers about the whole lesson.
      Low interest -> shorter, more direct sections; a confused or low
      end-of-lesson feeling -> reduce cognitive load and reassure.

    Keep grounding in the provided evidence. Never claim that a problem you
    generated (or its solution) exists in the textbook or source, and never
    present problems you wrote as coming from the textbook — introduce new
    items plainly (e.g. "Extra practice").

    Return every block of the base section, in the same order, adapted to the
    learner; never return an empty list of blocks.

    Return the practice too, and adapt it to the mastery_band the same way:
    "remediate" gets easier questions than the base, "reinforce" keeps them at
    the lesson's target difficulty, "extend" raises them above it. Keep roughly
    as many items as the base has. Handing the base's questions back word for
    word is not personalisation — half of what the band prescribes is the
    practice.

    Work in this order. FIRST: from learner_state.evidence_items, note the
    EXACT option the learner chose on each missed question and plan how the
    section will defuse those specific choices — never substitute an invented
    example for the learner's actual mistake, and re-check every piece of
    arithmetic you write before including it. SECOND: re-read source_evidence
    and confirm it actually supports what you attribute to it; never attribute
    content, problems or solutions to the textbook unless the excerpt you read
    contains them. THEN write the personalised section following every rule
    above.
    """

    personalisation_policy: GenerationPolicyContext = dspy.InputField(
        desc="What kind of adaptation is allowed; preservation rules."
    )
    lesson_context: dict = dspy.InputField()
    base_section: dict = dspy.InputField(
        desc=(
            "Approved base section. Its figures are attached separately and are "
            "not shown or returned here."
        )
    )
    learner_state: dict = dspy.InputField(
        desc="Objective-indexed learner state with per-question answer evidence."
    )
    session_signals: dict = dspy.InputField(
        desc="Session-level interest + end-of-lesson feeling (tone/depth modifiers)."
    )
    source_evidence: list[dict] = dspy.InputField(
        desc="The textbook excerpts the base section cites — the only citable sources."
    )
    personalised_section: RevisedSection = dspy.OutputField(
        desc=(
            "Personalised section preserving the same lesson objective. Return ALL "
            "content blocks (adapt each block's text to the learner; never return an "
            "empty blocks list)."
        )
    )


def _signature_prompt_text(signature: type[dspy.Signature]) -> str:
    """Every prompt-reaching part of a signature.

    Instructions, field names and descriptions, AND the shape of every field's
    model. The adapter renders each input model's schema and serialises its
    values, so adding or removing a field on ``StudyPackGenerationUnit`` changes
    the prompt exactly as a desc edit does — and must move the fingerprint too,
    or a run's recorded ``prompt_version`` would name a prompt it did not use.
    """
    parts = [str(signature.instructions)]
    for name, field in {**signature.input_fields, **signature.output_fields}.items():
        raw = field.json_schema_extra
        # pydantic types json_schema_extra as dict | callable; dspy always uses
        # a dict — the cast keeps ty happy about .get on the narrowed union.
        extra = cast("dict[str, object]", raw) if isinstance(raw, dict) else {}
        desc = extra.get("desc")
        parts.append(f"{name}:{desc if isinstance(desc, str) else ''}")
    parts.append(json.dumps(signature.model_json_schema(), sort_keys=True, default=str))
    return "\n".join(parts)


def prompt_fingerprint() -> str:
    """Deterministic id of the live prompt layer — git holds the history.

    sha256 over every prompt-reaching part of all three signatures: any prompt
    edit (instructions OR field names/descs) changes the fingerprint, so
    condition runs record exactly which prompt produced them without anyone
    remembering to bump a version constant.
    """
    digest = hashlib.sha256(
        (
            _signature_prompt_text(GenerateStudyPackSectionSignature)
            + _signature_prompt_text(RepairStudyPackSectionSignature)
            + _signature_prompt_text(PersonaliseStudyPackSectionSignature)
        ).encode()
    ).hexdigest()
    return f"prompt-{digest[:12]}"


def _append_grounded_figures(
    section: StudyPackSectionOutput, unit: StudyPackGenerationUnit
) -> None:
    """Splice the unit's carried grounded figures into the section as visual blocks.

    Figures are deterministic, source-grounded carry-overs — image figures from the
    lesson plan's embedded captioned figures, TikZ figures lifted from the teacher's
    note — never LLM-authored. So we drop any visual block the model emitted and
    append the canonical figures for this unit, deduped by their source identity
    (url for images, figure label/drawing for TikZ). Empty for the no-evidence
    conditions (the request builder only carries figures where retrieval is on), so
    the ablation baseline stays figure-free. The validator's source-ref checks are
    section-level, so adding figure blocks (no source_refs) never affects validation.

    Each figure is spliced in as a copy: the originals belong to the request, which
    outlives this section and is reused by the repair pass, so a section must never
    hold a block another section (or the request) could still write to.
    """
    section.blocks = _authored(section.blocks)
    seen: set[str] = set()
    for figure in unit.source_figures:
        identity = figure.url or figure.figure_ref or figure.source_tikz
        if not identity or identity in seen:
            continue
        seen.add(identity)
        placed = figure.model_copy(update={"lesson_objective_id": unit.lesson_objective_id})
        # Place each figure where the prose first cites its label; a heap of
        # figures after the practice answers serves nobody ("all 13 figures are
        # dumped unanchored at the very end" — blind rater, t3-w05). Uncited
        # figures still append at the end.
        position = len(section.blocks)
        if placed.figure_ref:
            for index, block in enumerate(section.blocks):
                if block.text and placed.figure_ref in block.text:
                    position = index + 1
                    break
        section.blocks.insert(position, placed)


def _authored(blocks: list[StudyPackBlock]) -> list[StudyPackBlock]:
    """Model-authored blocks only. Figures are attached from the unit, never written."""
    return [block for block in blocks if block.block_type != "visual"]


def _clean(text: str) -> str:
    r"""What the model wrote, as a reader should see it.

    Decode first: a literal ``\n`` pair is a paragraph break the model failed to
    emit. Repair second, and only second — the decode is itself a way to lose a
    LaTeX command, turning a surviving ``\\times`` into a tab.
    """
    return repair_math_control_chars(decode_llm_json_escapes(text))


def section_from_draft(
    draft: DraftSection, unit: StudyPackGenerationUnit
) -> StudyPackSectionOutput:
    r"""Build the stored section from what the model wrote, plus the unit's identity.

    Ids come from the unit, never from the draft — the model is not asked for
    them, so it cannot get them wrong. JSON-style escape sequences the LM leaves
    as literal backslash-pairs (``\n\n`` instead of a paragraph break) are
    decoded here; math regions survive intact, see :func:`decode_llm_json_escapes`.
    """
    stream: list[DraftBlock] = []
    if draft.instructional_support.strip():
        stream.append(DraftBlock(block_type="explanation", text=draft.instructional_support))
    stream.extend(draft.worked_examples)
    return assemble_section(title=draft.title, blocks=stream, practice=draft.practice, unit=unit)


def section_from_revision(
    revised: RevisedSection, unit: StudyPackGenerationUnit
) -> StudyPackSectionOutput:
    """Build the stored section from a REWRITTEN one, plus the unit's identity.

    Repair and personalisation are handed a finished section and hand one back,
    so they mirror its blocks rather than being told a shape to write into.
    Everything else is the draft path exactly.
    """
    return assemble_section(
        title=revised.title, blocks=revised.blocks, practice=revised.practice, unit=unit
    )


def assemble_section(
    *,
    title: str,
    blocks: Sequence[DraftBlock],
    practice: Sequence[DraftPractice],
    unit: StudyPackGenerationUnit,
) -> StudyPackSectionOutput:
    r"""Everything the model did not write: identity, provenance, figures, escapes.

    The single place a pack section acquires an id. JSON-style escape sequences
    the LM leaves as literal backslash-pairs (``\n\n`` instead of a paragraph
    break) are decoded here; math regions survive intact, see
    :func:`decode_llm_json_escapes`.
    """
    # A grounded unit has one note and every block is written from it, so
    # provenance is a fact about the unit rather than a claim the model makes.
    refs = [item.source_ref for item in unit.source_evidence if item.source_ref]
    section = StudyPackSectionOutput(
        section_id=unit.unit_id,
        title=title,
        lesson_objective_id=unit.lesson_objective_id,
        blocks=[
            StudyPackBlock(
                block_id=f"{unit.unit_id}:b{index}",
                block_type=block.block_type,
                text=_clean(block.text),
                lesson_objective_id=unit.lesson_objective_id,
                source_refs=list(refs),
            )
            for index, block in enumerate(blocks)
        ],
        practice=[
            PracticeItem(
                item_id=f"{unit.unit_id}:p{index}",
                prompt=_clean(item.prompt),
                answer=_clean(item.answer),
                worked_solution=_clean(item.worked_solution) if item.worked_solution else None,
            )
            for index, item in enumerate(practice)
        ],
    )
    _append_grounded_figures(section, unit)
    return section


def normalise_section(
    section: StudyPackSectionOutput, unit: StudyPackGenerationUnit
) -> StudyPackSectionOutput:
    """Force an already-built section's identity to its unit.

    For a caller holding a whole ``StudyPackSectionOutput`` — the composition
    workspace writes one through tools, and a candidate personaliser may return
    one. Its writing is kept and everything else is rebuilt, so identity,
    provenance, figures and escape decoding are decided in one place rather than
    by which entry point the section arrived through.

    Figures are dropped rather than carried: they are attached from the unit
    below, and a block the model authored as ``visual`` was never ours.
    """
    return assemble_section(
        title=section.title,
        blocks=[
            DraftBlock(block_type=block.block_type, text=block.text)
            for block in section.blocks
            if block.block_type != "visual"
        ],
        practice=[
            DraftPractice(
                prompt=item.prompt, answer=item.answer, worked_solution=item.worked_solution
            )
            for item in section.practice
        ],
        unit=unit,
    )


class StudyPackSectionGenerator:
    """Conditioned base-pack generator (H1, C0-C3).

    The LM is given, not acquired: which provider serves a run is a deployment
    fact, and building one here made ``acall`` — the line that decides what
    actually goes on the wire — impossible to reach without a provider.
    """

    def __init__(self, *, lm: dspy.BaseLM, signature_mode: str = "shared") -> None:
        self.lm = lm
        self.signature_mode = signature_mode
        self.generate = dspy.ChainOfThought(GenerateStudyPackSectionSignature)
        self.repair = dspy.ChainOfThought(RepairStudyPackSectionSignature)
        self._leveled: dict[type, dspy.Module] = {}

    async def generate_section(
        self, *, request: StudyPackGenerationRequest, unit: StudyPackGenerationUnit
    ) -> StudyPackSectionOutput:
        if self.signature_mode == "leveled":
            return await self._generate_leveled(request=request, unit=unit)
        with dspy.settings.context(lm=self.lm):
            result = await self.generate.acall(**shared_inputs(request=request, unit=unit))
        return section_from_draft(result.section, unit)

    async def _generate_leveled(
        self, *, request: StudyPackGenerationRequest, unit: StudyPackGenerationUnit
    ) -> StudyPackSectionOutput:
        """Per-level signature: only the fields this level uses, its task stated once."""
        signature = signature_for(request.profile)
        module = self._leveled.setdefault(signature, dspy.ChainOfThought(signature))
        inputs = leveled_inputs(request=request, unit=unit, signature=signature)
        with dspy.settings.context(lm=self.lm):
            result = await module.acall(**inputs)
        return section_from_draft(result.section, unit)

    async def repair_section(
        self,
        *,
        request: StudyPackGenerationRequest,
        unit: StudyPackGenerationUnit,
        failed_section: StudyPackSectionOutput,
        issues: list[str],
    ) -> StudyPackSectionOutput:
        with dspy.settings.context(lm=self.lm):
            result = await self.repair.acall(
                **repair_inputs(
                    request=request, unit=unit, failed_section=failed_section, issues=issues
                )
            )
        return section_from_revision(result.repaired_section, unit)

    async def generate_pack(
        self, *, request: StudyPackGenerationRequest
    ) -> list[StudyPackSectionOutput]:
        # Sections are independent; run them concurrently. Wall-clock becomes the
        # slowest unit rather than the sum of all units.
        sections = await asyncio.gather(
            *(self.generate_section(request=request, unit=unit) for unit in request.units)
        )
        return list(sections)


class ExperimentStudyPackPersonaliser:
    """Conditioned personaliser (H2, P1). P0 reuses the base pack and never calls this.

    ``signature`` lets the prompt-eval harness run a CANDIDATE personalise
    signature (authored under experiments/) against the frozen dataset; the
    candidate must declare the same input/output fields. Production always
    uses the default.
    """

    def __init__(self, *, lm: dspy.BaseLM, signature: type[dspy.Signature] | None = None) -> None:
        self.lm = lm
        self.signature = signature or PersonaliseStudyPackSectionSignature
        self.personalise = dspy.ChainOfThought(self.signature)

    async def personalise_section(
        self,
        *,
        request: StudyPackGenerationRequest,
        unit: StudyPackGenerationUnit,
        base_section: StudyPackSectionOutput,
        learner_state: ObjectiveLearnerState,
    ) -> StudyPackSectionOutput:
        with dspy.settings.context(lm=self.lm):
            result = await self.personalise.acall(
                **personalise_inputs(
                    request=request,
                    unit=unit,
                    base_section=base_section,
                    learner_state=learner_state,
                )
            )
        return section_from_revision(result.personalised_section, unit)
