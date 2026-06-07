"""DSPy generation for the conditioned pipeline (eval-plan §15-17).

One base-pack signature serves C0-C3 (the request already carries only the
condition-allowed context); a separate personalisation signature serves P1. P0
never calls the LLM. A repair pass lets C3/P1 re-generate against validator
feedback. The DSPy layer contains no condition logic — it generates from what the
request provides.
"""

from __future__ import annotations

import logging

import dspy

from app.config import CONFIG
from app.domains.experiments.study_pack.requests import (
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SourceEvidenceItem,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.shared.llm_text import decode_llm_json_escapes

logger = logging.getLogger(__name__)


class GenerateStudyPackSectionSignature(dspy.Signature):
    """Generate one learner-facing study-pack section from the allowed context.

    The available context depends on the experimental condition and is already
    filtered into the inputs. Follow the policy exactly: when source evidence is
    provided and references are required, ground every claim in it and cite the
    matching source_ref on each block; when no evidence is provided, do not invent
    sources. Preserve the given lesson objective.
    """

    policy: GenerationPolicyContext = dspy.InputField(desc="Condition-specific generation policy.")
    lesson_context: LessonContextForGeneration = dspy.InputField(
        desc="Subject, grade, topic, subtopic, and lesson objectives."
    )
    unit_context: StudyPackGenerationUnit = dspy.InputField(
        desc="The objective-level or lesson-step-level generation unit."
    )
    source_evidence: list[SourceEvidenceItem] = dspy.InputField(
        desc="Approved source evidence. Empty for C0 and C1."
    )
    output: StudyPackSectionOutput = dspy.OutputField(
        desc="Generated section with objective and source metadata."
    )


class RepairStudyPackSectionSignature(dspy.Signature):
    """Repair a study-pack section that failed deterministic validation.

    Keep the same lesson objective. Fix exactly the listed issues — typically
    missing or invalid source references — using only the provided evidence.
    """

    policy: GenerationPolicyContext = dspy.InputField()
    lesson_context: LessonContextForGeneration = dspy.InputField()
    unit_context: StudyPackGenerationUnit = dspy.InputField()
    source_evidence: list[SourceEvidenceItem] = dspy.InputField()
    failed_section: StudyPackSectionOutput = dspy.InputField(desc="The section that failed.")
    validation_issues: list[str] = dspy.InputField(desc="Concrete issues to fix.")
    output: StudyPackSectionOutput = dspy.OutputField(desc="Repaired section.")


class PersonaliseStudyPackSectionSignature(dspy.Signature):
    """Personalise an approved base study-pack section for one focal learner.

    The lesson objective MUST be preserved. Adapt depth, scaffolding and examples
    to the learner's objective-indexed state (remediate / reinforce / extend, plus
    any misconceptions). Keep grounding in the provided evidence and its source_refs.
    """

    policy: GenerationPolicyContext = dspy.InputField(desc="Personalisation + preservation policy.")
    lesson_context: LessonContextForGeneration = dspy.InputField()
    base_section: StudyPackSectionOutput = dspy.InputField(desc="Approved base section.")
    learner_state: ObjectiveLearnerState = dspy.InputField(desc="Objective-indexed learner state.")
    source_evidence: list[SourceEvidenceItem] = dspy.InputField()
    output: StudyPackSectionOutput = dspy.OutputField(
        desc=(
            "Personalised section preserving the same lesson objective. Return ALL "
            "content blocks (adapt each block's text to the learner; never return an "
            "empty blocks list)."
        )
    )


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
    """
    section.blocks = [block for block in section.blocks if block.block_type != "visual"]
    seen: set[str] = set()
    for figure in unit.source_figures:
        if not figure.url or figure.url in seen:
            continue
        seen.add(figure.url)
        figure.lesson_objective_id = unit.lesson_objective_id
        section.blocks.append(figure)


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
        return _normalise_section(result.output, unit)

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
        return _normalise_section(result.output, unit)

    async def generate_pack(
        self, *, request: StudyPackGenerationRequest
    ) -> list[StudyPackSectionOutput]:
        return [await self.generate_section(request=request, unit=unit) for unit in request.units]


class ExperimentStudyPackPersonaliser:
    """Conditioned personaliser (H2, P1). P0 reuses the base pack and never calls this."""

    def __init__(self) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
        self.personalise = dspy.ChainOfThought(PersonaliseStudyPackSectionSignature)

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
                policy=request.policy,
                lesson_context=request.lesson_context,
                base_section=base_section,
                learner_state=learner_state,
                source_evidence=unit.source_evidence,
            )
        return _normalise_section(result.output, unit)
