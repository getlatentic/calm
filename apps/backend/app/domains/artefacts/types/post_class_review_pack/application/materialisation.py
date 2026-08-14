"""The product-owned request for persisting a generated review pack."""

from dataclasses import dataclass
from typing import Protocol

from app.domains.artefacts.core.domain.types import ArtefactScope

from ..domain.generated_review_pack import GeneratedReviewPack


@dataclass(frozen=True)
class ReviewPackMaterialisation:
    """Everything the artefact writer needs, without an experiment record."""

    condition_run_id: str
    plan_version_id: str
    scope: ArtefactScope
    learner_id: str | None
    result: GeneratedReviewPack
    requires_teacher_review: bool


class ReviewPackArtefactWriter(Protocol):
    """Stage one generated review pack in its owning database transaction."""

    def stage(self, materialisation: ReviewPackMaterialisation) -> None: ...
