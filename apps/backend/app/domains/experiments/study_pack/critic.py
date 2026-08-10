"""LLM critique of generated content — the reading half of C3's validation.

eval-plan §20. The checks in ``validator`` compare id sets and field presence;
none of them reads a sentence, so a pack can invent a causal claim, contradict
its own worked example, or address the teacher instead of the learner and still
pass every one. This module supplies the checks that must read prose. It reports
in the same ``CheckResult`` shape, so the repair path consumes them unchanged.
"""

from __future__ import annotations

import asyncio
from typing import Literal

import dspy
from pydantic import BaseModel, ConfigDict, Field

from app.domains.experiments.study_pack.profiles import ValidationCheck
from app.domains.experiments.study_pack.request_builder import learner_setting
from app.domains.experiments.study_pack.requests import (
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.validator import CheckResult
from app.infra.dspy_lm import build_dspy_lm

# What the critic is asked to look for, and the profile check each one answers.
ContentDefect = Literal["grounding", "consistency", "audience"]
CONTENT_CHECKS: dict[ContentDefect, ValidationCheck] = {
    "grounding": "content_grounding",
    "consistency": "internal_consistency",
    "audience": "learner_facing_register",
}


class CriticFinding(BaseModel):
    """One defect in a study-pack section, tied to the text that carries it."""

    model_config = ConfigDict(extra="forbid")

    defect: ContentDefect = Field(..., description="Which kind of defect this is.")
    quote: str = Field(
        ...,
        min_length=1,
        description="The exact words from the section that carry the defect, copied verbatim.",
    )
    problem: str = Field(..., min_length=1, description="What is wrong with them.")


class CritiqueStudyPackSectionSignature(dspy.Signature):
    """Find text in a study-pack section that must not reach a learner.

    Read the section as the 11-to-13 year old it is written for. Report a
    finding only where you can quote the exact words that carry the defect, and
    only for these three kinds:

    grounding — something stated as fact that is false or unfounded: a wrong
      definition or rule, a claim about real events or people that never
      happened, a cause or reason invented to explain the numbers, or material
      from a topic this lesson did not cover. Made-up numbers in an example or
      practice question are ordinary teaching and are NOT a defect; what must
      never be invented is an explanation OF them, or a fact about the world.
      Teaching the lesson's own topic is what the section is FOR, so standard
      definitions, explanations and extra practice belong in it whether or not
      the evidence spells them out. Anything the evidence itself states is
      settled — this class was taught it, so never report it, and never correct
      it towards a more general or more advanced formulation. Report invention,
      never elaboration.
    consistency — a statement the section's own tables, numbers or examples
      contradict, or a worked answer that does not follow from its own working.
    audience — text written for anyone other than the learner: labels naming
      the lesson's own stages or objectives, narration of what the teacher does
      in class, or any mention of where the material came from ("the source",
      "the textbook", "the evidence", "the lesson note"). Numbered steps inside
      a worked solution or a set of instructions to the reader are how a method
      is taught and are NOT a defect. The learner is reading about the subject,
      never about how the page was made.

    Work through the section to the end and report every defect you find, not
    only the clearest one. Report nothing about style, tone, length or how much
    of the objective is covered. Return an empty list when the section is clean.
    """

    setting: str = dspy.InputField(
        desc=(
            "The curriculum and country this pack is written for. Vocabulary normal in "
            "that setting is correct even where another one would say it differently."
        )
    )
    lesson_objective: str = dspy.InputField(desc="What this section is meant to teach.")
    teaching_evidence: str = dspy.InputField(
        desc="What the class was taught, as recorded by the teacher. May be empty."
    )
    section_to_review: str = dspy.InputField(desc="The section exactly as the learner reads it.")
    findings: list[CriticFinding] = dspy.OutputField(
        desc="Every defect found, each quoting the section verbatim. Empty when there are none."
    )


def learner_view(section: StudyPackSectionOutput) -> str:
    """The section as the learner reads it — prose only.

    Handing the critic the section MODEL made it review the serialised JSON:
    on ``t3-w06`` it reported ``"block_id"`` and ``"block_type"`` as text shown
    to the learner, 17 findings of pure noise. It can only judge what reaches a
    reader if it is given what reaches a reader.
    """
    parts = [section.title, *(block.text or block.caption or "" for block in section.blocks)]
    # Practice is learner-facing, so a critic blind to it reviews half the section. The
    # answer goes in as its own part: a wrong answer key is a defect the critic should
    # find, and it is what the blinded judges hit hardest.
    for item in section.practice:
        parts += [item.prompt, item.answer, item.worked_solution or ""]
    return "\n\n".join(part.strip() for part in parts if part and part.strip())


def _evidence_text(unit: StudyPackGenerationUnit | None) -> str:
    if unit is None:
        return ""
    return "\n\n".join(item.excerpt for item in unit.source_evidence if item.excerpt)


def _describe(finding: CriticFinding) -> str:
    return f'"{finding.quote.strip()}" — {finding.problem.strip()}'


def _as_check_result(
    check: ValidationCheck, findings: list[tuple[str, CriticFinding]]
) -> CheckResult:
    """Fold every finding of one kind into the single result the repair path reads."""
    if not findings:
        return CheckResult(check=check, passed=True)
    # Each finding names its section, so a section's repair reads only its own.
    described = [f"{objective_id}: {_describe(finding)}" for objective_id, finding in findings]
    return CheckResult(
        check=check,
        passed=False,
        message="; ".join(described),
        details={
            "sections_with_findings": sorted({objective_id for objective_id, _ in findings}),
            "findings": described,
        },
    )


class StudyPackCritic:
    """Reads each generated section against the teaching evidence behind it."""

    def __init__(self) -> None:
        self.lm = build_dspy_lm()
        self.critique = dspy.ChainOfThought(CritiqueStudyPackSectionSignature)

    async def review(
        self,
        *,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        checks: tuple[ValidationCheck, ...],
    ) -> list[CheckResult]:
        """Critique every section in parallel, as one result per enabled check."""
        wanted = {defect: check for defect, check in CONTENT_CHECKS.items() if check in checks}
        if not wanted:
            return []
        units = {unit.lesson_objective_id: unit for unit in request.units}
        reviewed = await asyncio.gather(
            *(
                self._review_section(
                    unit=units.get(s.lesson_objective_id),
                    section=s,
                    setting=learner_setting(request.lesson_context),
                )
                for s in sections
            )
        )
        found = [pair for section_findings in reviewed for pair in section_findings]
        return [
            _as_check_result(check, [pair for pair in found if pair[1].defect == defect])
            for defect, check in wanted.items()
        ]

    async def _review_section(
        self,
        *,
        unit: StudyPackGenerationUnit | None,
        section: StudyPackSectionOutput,
        setting: str,
    ) -> list[tuple[str, CriticFinding]]:
        view = learner_view(section)
        with dspy.settings.context(lm=self.lm):
            result = await self.critique.acall(
                setting=setting,
                lesson_objective=unit.objective_text if unit else section.title,
                teaching_evidence=_evidence_text(unit),
                section_to_review=view,
            )
        # Precision filter: a finding whose quote does not occur in the learner
        # view is a finding about text the learner never sees — hallucinated or
        # aimed at serialization. R5's 11-finding over-fire shipped repairs for
        # exactly such findings; dropping them is mechanical and free.
        findings = [finding for finding in (result.findings or []) if finding.quote.strip() in view]
        return [(section.lesson_objective_id, finding) for finding in findings]
