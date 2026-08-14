"""Learner-facing artefact specification for review-pack generation."""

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


REVISION_PACK_SPEC_REQUIREMENTS = (
    "Speak directly to the learner about the mathematics, never about the lesson "
    "as an event: no mention of the teacher or what happened in class, no lesson "
    "step or objective labels, no mention of where any material came from.",
    "Write your own learner-facing section title; nothing in the inputs is a "
    "heading for the reader.",
    "Teach the objective inside this lesson's topic and subtopic: examples and "
    "practice must be of the kind the topic names (a lesson on algebraic "
    "expressions practises on algebraic terms, not on bare numbers).",
    "Every practice question must have its answer in the section - answers at "
    "the end, so the learner attempts first and then checks.",
    "Never refer to a picture, space, partner or answer key that is not in the pack itself.",
)


def revision_pack_spec(grade_level: str) -> ArtefactSpec:
    """Build the take-home revision-pack brief for one grade band."""
    reader = _GRADE_AUDIENCES.get(grade_level.strip().upper(), "a secondary student")
    return ArtefactSpec(
        artefact="one section of a take-home revision pack",
        audience=f"{reader} who sat in this lesson and is revising alone at home",
        requirements=list(REVISION_PACK_SPEC_REQUIREMENTS),
    )
