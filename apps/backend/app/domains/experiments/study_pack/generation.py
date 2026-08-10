"""DSPy generation for the conditioned pipeline (eval-plan §15-17).

One base-pack signature serves C0-C3 (the request already carries only the
condition-allowed context); a separate personalisation signature serves P1. P0
never calls the LLM. A repair pass lets C3/P1 re-generate against validator
feedback. The DSPy layer contains no condition logic — it generates from what the
request provides.
"""

from __future__ import annotations

import hashlib
import json
import logging
from typing import cast

import dspy

from app.config import CONFIG
from app.domains.experiments.study_pack.requests import (
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SessionSignals,
    SourceEvidenceItem,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.shared.llm_text import decode_llm_json_escapes

logger = logging.getLogger(__name__)


class GenerateStudyPackSectionSignature(dspy.Signature):
    """Generate one learner-facing study-pack section from the provided context.

    Use ONLY the context given in the inputs. Follow the policy exactly: when
    source evidence is provided and references are required, ground every claim
    in it and cite the matching source_ref on each block; when no evidence is
    provided, do not invent sources. Preserve the given lesson objective.
    """

    policy: GenerationPolicyContext = dspy.InputField(
        desc="The generation rules to follow exactly."
    )
    lesson_context: LessonContextForGeneration = dspy.InputField(
        desc="Subject, grade, topic, subtopic, and lesson objectives."
    )
    unit_context: StudyPackGenerationUnit = dspy.InputField(
        desc="The objective-level or lesson-step-level generation unit."
    )
    source_evidence: list[SourceEvidenceItem] = dspy.InputField(
        desc="Approved textbook evidence. May be empty — then do not cite any sources."
    )
    section: StudyPackSectionOutput = dspy.OutputField(
        desc="Generated section with objective and source metadata."
    )


class RepairStudyPackSectionSignature(dspy.Signature):
    """Repair a study-pack section that failed deterministic validation.

    Make the SMALLEST edit that fixes exactly the issues listed in
    validation_issues: delete or rewrite only the offending text and keep every
    other sentence and block exactly as it is. Keep the same lesson objective.
    When an issue quotes a phrase, that phrase must not appear in the repaired
    section. Never add new claims about where content came from; cite a
    source_ref only on text drawn from the provided evidence.
    """

    policy: GenerationPolicyContext = dspy.InputField()
    lesson_context: LessonContextForGeneration = dspy.InputField()
    unit_context: StudyPackGenerationUnit = dspy.InputField(
        desc="The lesson objective this section teaches, with its approved source evidence."
    )
    source_evidence: list[SourceEvidenceItem] = dspy.InputField()
    failed_section: StudyPackSectionOutput = dspy.InputField(
        desc="The section to fix. Return it with the smallest possible edit."
    )
    validation_issues: list[str] = dspy.InputField(
        desc=(
            "The exact problems to fix; any phrase quoted here must NOT appear "
            "in the repaired section."
        )
    )
    repaired_section: StudyPackSectionOutput = dspy.OutputField(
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

    Keep grounding in the provided evidence and its source_refs. Cite a
    source_ref ONLY on text that actually uses that excerpt's content. Never
    claim that a problem you generated (or its solution) exists in the
    textbook or source, and never present problems you wrote as coming from
    the textbook — introduce new items plainly (e.g. "Extra practice"), with
    no source attribution.

    Work in this order. FIRST: from learner_state.evidence_items, note the
    EXACT option the learner chose on each missed question and plan how the
    section will defuse those specific choices — never substitute an invented
    example for the learner's actual mistake, and re-check every piece of
    arithmetic you write before including it. SECOND: before citing any
    source_ref, re-read that excerpt in source_evidence and confirm it
    actually supports the text you attach it to; never attribute content,
    problems or solutions to the textbook unless the excerpt you read
    contains them. THEN write the personalised section following every rule
    above.
    """

    personalisation_policy: GenerationPolicyContext = dspy.InputField(
        desc="What kind of adaptation is allowed; preservation rules."
    )
    lesson_context: LessonContextForGeneration = dspy.InputField()
    base_section: StudyPackSectionOutput = dspy.InputField(desc="Approved base section.")
    learner_state: ObjectiveLearnerState = dspy.InputField(
        desc="Objective-indexed learner state with per-question answer evidence."
    )
    session_signals: SessionSignals | None = dspy.InputField(
        desc="Session-level interest + end-of-lesson feeling (tone/depth modifiers)."
    )
    source_evidence: list[SourceEvidenceItem] = dspy.InputField(
        desc="The textbook excerpts the base section cites — the only citable sources."
    )
    personalised_section: StudyPackSectionOutput = dspy.OutputField(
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

    Figures are deterministic, textbook-grounded carry-overs (from the lesson plan's
    already-embedded captioned figures), never LLM-authored — so we drop any visual
    block the model emitted and append the canonical figures for this unit, deduped by
    url. Empty for C0/C1/P0 (the request builder only carries figures for C2/C3/P1), so
    the ablation baseline stays figure-free. The validator's source-ref checks are
    section-level, so adding figure blocks (no source_refs) never affects validation.

    Each figure is spliced in as a copy: the originals belong to the request, which
    outlives this section and is reused by the repair pass, so a section must never
    hold a block another section (or the request) could still write to.
    """
    section.blocks = [block for block in section.blocks if block.block_type != "visual"]
    seen: set[str] = set()
    for figure in unit.source_figures:
        if not figure.url or figure.url in seen:
            continue
        seen.add(figure.url)
        section.blocks.append(
            figure.model_copy(update={"lesson_objective_id": unit.lesson_objective_id})
        )


def _normalise_section(
    section: StudyPackSectionOutput, unit: StudyPackGenerationUnit
) -> StudyPackSectionOutput:
    r"""Force the section's identity to its unit so coverage/scope checks align.

    Also decodes any JSON-style escape sequences the LLM leaves as literal
    backslash-pairs in the block text / caption (e.g. ``\n\n`` instead of a
    real paragraph break). Math regions are left intact so LaTeX commands
    like ``\times`` survive — see :func:`decode_llm_json_escapes`.
    """
    section.section_id = unit.unit_id
    section.lesson_objective_id = unit.lesson_objective_id
    for index, block in enumerate(section.blocks):
        block.lesson_objective_id = unit.lesson_objective_id
        if not block.block_id:
            block.block_id = f"{unit.unit_id}:b{index}"
        if block.text:
            block.text = decode_llm_json_escapes(block.text)
        if block.caption:
            block.caption = decode_llm_json_escapes(block.caption)
    _append_grounded_figures(section, unit)
    return section


class StudyPackSectionGenerator:
    """Conditioned base-pack generator (H1, C0-C3)."""

    def __init__(self) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
        self.generate = dspy.ChainOfThought(GenerateStudyPackSectionSignature)
        self.repair = dspy.ChainOfThought(RepairStudyPackSectionSignature)

    async def generate_section(
        self, *, request: StudyPackGenerationRequest, unit: StudyPackGenerationUnit
    ) -> StudyPackSectionOutput:
        with dspy.settings.context(lm=self.lm):
            result = await self.generate.acall(
                policy=request.policy,
                lesson_context=request.lesson_context,
                unit_context=unit,
                source_evidence=unit.source_evidence,
            )
        return _normalise_section(result.section, unit)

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
                policy=request.policy,
                lesson_context=request.lesson_context,
                unit_context=unit,
                source_evidence=unit.source_evidence,
                failed_section=failed_section,
                validation_issues=issues,
            )
        return _normalise_section(result.repaired_section, unit)

    async def generate_pack(
        self, *, request: StudyPackGenerationRequest
    ) -> list[StudyPackSectionOutput]:
        return [await self.generate_section(request=request, unit=unit) for unit in request.units]


class ExperimentStudyPackPersonaliser:
    """Conditioned personaliser (H2, P1). P0 reuses the base pack and never calls this.

    ``signature`` lets the prompt-eval harness run a CANDIDATE personalise
    signature (authored under experiments/) against the frozen dataset; the
    candidate must declare the same input/output fields. Production always
    uses the default.
    """

    def __init__(self, signature: type[dspy.Signature] | None = None) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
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
                personalisation_policy=request.policy,
                lesson_context=request.lesson_context,
                base_section=base_section,
                learner_state=learner_state,
                session_signals=request.session_signals,
                source_evidence=unit.source_evidence,
            )
        return _normalise_section(result.personalised_section, unit)
