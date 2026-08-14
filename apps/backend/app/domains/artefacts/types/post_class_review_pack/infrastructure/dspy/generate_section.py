"""Generate one base review-pack section."""

from __future__ import annotations

import dspy

from app.domains.artefacts.types.post_class_review_pack.application.request.schemas import (
    ReviewPackRequest,
    SectionGenerationUnit,
)
from app.domains.artefacts.types.post_class_review_pack.domain.section.assembly import (
    section_from_draft,
)
from app.domains.artefacts.types.post_class_review_pack.domain.section.schemas import (
    ReviewPackSection,
)

from .contracts.write_section import ContractMode, WriteSection, signature_for
from .prompt_fingerprint import record_prompt
from .prompt_projection import leveled_inputs, shared_inputs


class GenerateSection(dspy.Module):
    """Model-backed base review-pack section generator.

    The LM is given, not acquired: which provider serves a run is a deployment
    fact, and building one here made ``acall`` — the line that decides what
    actually goes on the wire — impossible to reach without a provider.
    """

    def __init__(
        self,
        *,
        lm: dspy.BaseLM,
        contract_mode: ContractMode = "shared",
    ) -> None:
        super().__init__()
        self.lm = lm
        self.contract_mode = contract_mode
        self.generate_predictor = dspy.ChainOfThought(WriteSection)
        self._leveled: dict[type, dspy.Module] = {}

    async def aforward(
        self, *, request: ReviewPackRequest, unit: SectionGenerationUnit
    ) -> ReviewPackSection:
        if self.contract_mode == "leveled":
            return await self._generate_leveled(request=request, unit=unit)
        record_prompt("base_generation", WriteSection)
        result = await self.generate_predictor.acall(**shared_inputs(request=request, unit=unit))
        return section_from_draft(result.section, unit)

    async def generate_section(
        self, *, request: ReviewPackRequest, unit: SectionGenerationUnit
    ) -> ReviewPackSection:
        """Run this DSPy program for one policy-filtered generation unit."""
        with dspy.settings.context(lm=self.lm):
            section: ReviewPackSection = await self.acall(request=request, unit=unit)
        return section

    async def _generate_leveled(
        self, *, request: ReviewPackRequest, unit: SectionGenerationUnit
    ) -> ReviewPackSection:
        """Per-level signature: only the fields this level uses, its task stated once."""
        signature = signature_for(request.generation_policy)
        module = self._leveled.get(signature)
        if module is None:
            module = dspy.ChainOfThought(signature)
            self._leveled[signature] = module
        inputs = leveled_inputs(request=request, unit=unit, signature=signature)
        record_prompt(f"base_generation.{signature.__name__}", signature)
        result = await module.acall(**inputs)
        return section_from_draft(result.section, unit)
