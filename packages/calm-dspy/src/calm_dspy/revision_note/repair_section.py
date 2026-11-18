"""Repair one generated section under explicit validation findings."""

from __future__ import annotations

import dspy
from calm.revision_note.domain.pipeline import (
    CURRENT_PIPELINE,
    ReviewPackPipeline,
)
from calm.revision_note.domain.section.assembly import (
    section_from_revision,
)
from calm.revision_note.domain.section.schemas import (
    ReviewPackSection,
    RevisedSection,
)
from calm.revision_note.request.schemas import (
    ReviewPackRequest,
    SectionGenerationUnit,
)

from calm_dspy.revision_note.contracts.repair_section import repair_contract
from calm_dspy.revision_note.prompt_fingerprint import record_prompt
from calm_dspy.revision_note.prompt_projection import repair_inputs


class RepairGeneratedSection(dspy.Module):
    """Repair one failed section while preserving its generation unit."""

    def __init__(self, *, lm: dspy.BaseLM, pipeline: ReviewPackPipeline = CURRENT_PIPELINE) -> None:
        super().__init__()
        self.lm = lm
        self.contract = repair_contract(pipeline)
        self.repair = dspy.ChainOfThought(self.contract)

    async def aforward(
        self,
        *,
        request: ReviewPackRequest,
        unit: SectionGenerationUnit,
        failed_section: ReviewPackSection,
        issues: list[str],
    ) -> ReviewPackSection:
        record_prompt("section_repair", self.contract)
        result = await self.repair.acall(
            **repair_inputs(
                request=request,
                unit=unit,
                failed_section=failed_section,
                issues=issues,
            )
        )
        revised = RevisedSection.model_validate(result.repaired_section.model_dump())
        return section_from_revision(revised, unit)

    async def repair_section(
        self,
        *,
        request: ReviewPackRequest,
        unit: SectionGenerationUnit,
        failed_section: ReviewPackSection,
        issues: list[str],
    ) -> ReviewPackSection:
        with dspy.settings.context(lm=self.lm):
            repaired: ReviewPackSection = await self.acall(
                request=request,
                unit=unit,
                failed_section=failed_section,
                issues=issues,
            )
        return repaired
