"""The post-class revision pack as a registered kind of material."""

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType

REVISION_PACK = MaterialSpecification(
    kind=ArtefactType.POST_CLASS_REVIEW_PACK,
    material="one section of a take-home revision pack",
    audience="{reader} who sat in this lesson and is revising alone at home",
    levels=frozenset({ArtefactScope.CLASS_LEVEL, ArtefactScope.LEARNER_LEVEL}),
    structure=(
        "one section per lesson objective, in the plan's order",
        "title",
        "instructional support: explanation blocks",
        "worked examples",
        "practice, each item with the answer it is checked against",
        "answers collected after the activities",
    ),
    requirements=(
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
    ),
    adaptable=(
        "depth of explanation",
        "worked support",
        "hints",
        "feedback",
        "practice difficulty",
    ),
)
