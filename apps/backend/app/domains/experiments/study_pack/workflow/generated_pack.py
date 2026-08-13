"""Generated study pack plus its reproducibility and validation record."""

from pydantic import BaseModel, ConfigDict, Field

from ..generation.prompt_provenance import PromptProvenance
from ..request.schemas import StudyPackRequest
from ..section.personalisation import SectionPersonalisation
from ..section.schemas import StudyPackSectionOutput
from ..validation.schemas import ValidationResult


class GeneratedStudyPack(BaseModel):
    """The reproducible output produced for one experiment condition."""

    model_config = ConfigDict(extra="forbid")

    request: StudyPackRequest
    sections: list[StudyPackSectionOutput]
    validation: ValidationResult | None = None
    validation_before_repair: ValidationResult | None = None
    validation_rounds: list[ValidationResult] = Field(default_factory=list)
    repaired: bool = False
    prompt_provenance: PromptProvenance = Field(default_factory=PromptProvenance)
    personalisation: list[SectionPersonalisation] = Field(default_factory=list)
