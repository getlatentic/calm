"""Personalise one approved section for a focal learner."""

from __future__ import annotations

import dspy

from ..request.schemas import (
    H2StudyPackRequest,
    ObjectiveLearnerState,
    SectionGenerationUnit,
)
from ..section.assembly import section_from_revision
from ..section.schemas import StudyPackSectionOutput
from .contracts.personalise_section import SectionPersonalisation
from .prompt_projection import personalise_inputs
from .prompt_provenance import record_prompt


class PersonaliseSection(dspy.Module):
    """Adapt one approved section to one learner's objective state."""

    def __init__(
        self,
        *,
        lm: dspy.BaseLM,
        contract: type[dspy.Signature] | None = None,
    ) -> None:
        super().__init__()
        self.lm = lm
        self.contract = contract or SectionPersonalisation
        self.personalise = dspy.ChainOfThought(self.contract)

    async def aforward(
        self,
        *,
        request: H2StudyPackRequest,
        unit: SectionGenerationUnit,
        base_section: StudyPackSectionOutput,
        learner_state: ObjectiveLearnerState,
    ) -> StudyPackSectionOutput:
        record_prompt(f"personalisation.{self.contract.__name__}", self.contract)
        result = await self.personalise.acall(
            **personalise_inputs(
                request=request,
                unit=unit,
                base_section=base_section,
                learner_state=learner_state,
            )
        )
        return section_from_revision(result.personalised_section, unit)

    async def personalise_section(
        self,
        *,
        request: H2StudyPackRequest,
        unit: SectionGenerationUnit,
        base_section: StudyPackSectionOutput,
        learner_state: ObjectiveLearnerState,
    ) -> StudyPackSectionOutput:
        with dspy.settings.context(lm=self.lm):
            personalised: StudyPackSectionOutput = await self.acall(
                request=request,
                unit=unit,
                base_section=base_section,
                learner_state=learner_state,
            )
        return personalised
