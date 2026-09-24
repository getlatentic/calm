"""Learner-facing artefact specification for review-pack generation."""

from app.domains.artefacts.core.domain.specification import ArtefactSpec
from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.materials import MATERIALS
from app.shared.readers import reader_for

from .schemas import LessonContextForGeneration

_CURRICULA = {"JSS": "the Nigerian UBE junior secondary (NERDC) mathematics curriculum"}


def learner_setting(context: LessonContextForGeneration) -> str:
    """Name the curriculum a section is written for."""
    grade = (context.grade_level or "").strip().upper()
    curriculum = next((text for prefix, text in _CURRICULA.items() if grade.startswith(prefix)), "")
    return f"{grade or 'unstated grade'}, {curriculum}" if curriculum else grade


def revision_pack_spec(grade_level: str) -> ArtefactSpec:
    """Build the take-home revision-pack brief for one grade band."""
    pack = MATERIALS.specification(ArtefactType.POST_CLASS_REVIEW_PACK)
    return pack.brief(reader_for(grade_level))
