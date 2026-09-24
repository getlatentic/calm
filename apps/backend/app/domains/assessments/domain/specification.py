"""The class test as a registered kind of material."""

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType

CLASS_TEST = MaterialSpecification(
    kind=ArtefactType.DIAGNOSTIC,
    material="a short multiple-choice class test on one lesson objective, taken after the lesson",
    audience="{reader} who sat in this lesson",
    levels=frozenset({ArtefactScope.CLASS_LEVEL}),
    structure=(
        "items for each lesson objective, in the plan's order",
        "stem",
        "four options keyed A-D",
        "one correct option",
        "a misconception code for each wrong option",
        "difficulty",
    ),
    requirements=(
        'Each item has a clear stem, exactly four options keyed "A"-"D" and one correct_option.',
        "For EACH of the three wrong options, give a short snake_case misconception code in "
        "distractor_misconceptions naming the specific error a student who picks it likely "
        'holds (e.g. "area_perimeter_confusion").',
        "Assign each item a difficulty of easy, medium or hard.",
        "Stay strictly within the objective and keep numbers grade-appropriate.",
        "Add no commentary outside the schema.",
    ),
)
