"""Learner-facing artefact specification for review-pack generation."""

from app.domains.artefacts.types.post_class_review_pack.domain.specification import REVISION_PACK

from .schemas import ArtefactSpec, LessonContextForGeneration

_GRADE_AUDIENCES = {
    "JSS1": "a junior secondary student aged about 11-13",
    "JSS2": "a junior secondary student aged about 12-14",
    "JSS3": "a junior secondary student aged about 13-15",
}

_CURRICULA = {"JSS": "the Nigerian UBE junior secondary (NERDC) mathematics curriculum"}


def learner_setting(context: LessonContextForGeneration) -> str:
    """Name the curriculum a section is written for."""
    grade = (context.grade_level or "").strip().upper()
    curriculum = next((text for prefix, text in _CURRICULA.items() if grade.startswith(prefix)), "")
    return f"{grade or 'unstated grade'}, {curriculum}" if curriculum else grade


def revision_pack_spec(grade_level: str) -> ArtefactSpec:
    """Build the take-home revision-pack brief for one grade band."""
    reader = _GRADE_AUDIENCES.get(grade_level.strip().upper(), "a secondary student")
    return ArtefactSpec(
        artefact=REVISION_PACK.material,
        audience=REVISION_PACK.audience_for(reader),
        requirements=list(REVISION_PACK.requirements),
    )
