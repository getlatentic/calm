"""Repair one generated section under explicit validation findings."""

from __future__ import annotations

import dspy

from ..request.schemas import SectionGenerationUnit, StudyPackRequest
from ..section.assembly import section_from_revision
from ..section.schemas import StudyPackSectionOutput
from .contracts.repair_section import RepairSection as RepairSectionContract
from .prompt_projection import repair_inputs
from .prompt_provenance import record_prompt


class RepairGeneratedSection(dspy.Module):
    """Repair one failed section while preserving its generation unit."""

    def __init__(self, *, lm: dspy.BaseLM) -> None:
        super().__init__()
        self.lm = lm
        self.repair = dspy.ChainOfThought(RepairSectionContract)

    async def aforward(
        self,
        *,
        request: StudyPackRequest,
        unit: SectionGenerationUnit,
        failed_section: StudyPackSectionOutput,
        issues: list[str],
    ) -> StudyPackSectionOutput:
        record_prompt("section_repair", RepairSectionContract)
        result = await self.repair.acall(
            **repair_inputs(
                request=request,
                unit=unit,
                failed_section=failed_section,
                issues=issues,
            )
        )
        return section_from_revision(result.repaired_section, unit)

    async def repair_section(
        self,
        *,
        request: StudyPackRequest,
        unit: SectionGenerationUnit,
        failed_section: StudyPackSectionOutput,
        issues: list[str],
    ) -> StudyPackSectionOutput:
        with dspy.settings.context(lm=self.lm):
            repaired: StudyPackSectionOutput = await self.acall(
                request=request,
                unit=unit,
                failed_section=failed_section,
                issues=issues,
            )
        return repaired
