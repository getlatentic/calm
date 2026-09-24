"""The lesson-note draft as a registered kind of material."""

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType

LESSON_NOTE_DRAFT = MaterialSpecification(
    kind=ArtefactType.LESSON_NOTE_DRAFT,
    material="one part of a lesson note, drafted from the lesson plan for the teacher to check",
    audience="the teacher who will teach this lesson to the class",
    levels=frozenset({ArtefactScope.CLASS_LEVEL}),
    structure=(
        "one part per lesson step, in the plan's order",
        "title",
        "teaching points: what to explain, in the order to explain it",
        "worked examples, each with its solution worked through",
        "questions to ask the class, each with the answer expected",
        "board summary",
    ),
    requirements=(
        "Write for the teacher, not the learner: notes to teach from, not a script to read out.",
        "Teach exactly this step's objective within the lesson's topic; add nothing the plan "
        "does not ask for.",
        "Every worked example and expected answer must be mathematically correct, with the "
        "working shown.",
        "Keep numbers and language right for the class's grade.",
        "Never present the draft as the teacher's own note or as something already taught.",
    ),
)
