"""Describes the take-home revision pack: who it is for and what it must do.

Framing the artefact and its reader is a separate concern from assembling the
request that generates it — this changes when the study's audience or curriculum
description changes, not when condition-profile assembly logic does.
"""

from __future__ import annotations

from app.domains.experiments.study_pack.requests import ArtefactSpec, LessonContextForGeneration

# Grade band -> who the reader is. Parameter data, not prompt copy: a different
# cohort edits this map (or passes its own spec), never the signature.
_GRADE_AUDIENCES = {
    "JSS1": "a junior secondary student aged about 11-13",
    "JSS2": "a junior secondary student aged about 12-14",
    "JSS3": "a junior secondary student aged about 13-15",
}

# JSS is the Nigerian junior-secondary system, so the setting is already implied by the
# grade — but only to a reader who knows that. Neither model did: the critic reported
# "mathematical set" as false because it is not the phrase it expects for a geometry
# set, though it is the standard one here and the teacher's own word.
_CURRICULA = {"JSS": "the Nigerian UBE junior secondary (NERDC) mathematics curriculum"}


def learner_setting(context: LessonContextForGeneration) -> str:
    """The curriculum a section is written for, named rather than left to be inferred."""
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
    """The take-home revision pack brief for one grade band."""
    reader = _GRADE_AUDIENCES.get(grade_level.strip().upper(), "a secondary student")
    return ArtefactSpec(
        artefact="one section of a take-home revision pack",
        audience=f"{reader} who sat in this lesson and is revising alone at home",
        requirements=list(REVISION_PACK_SPEC_REQUIREMENTS),
    )
