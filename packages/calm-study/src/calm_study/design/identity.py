"""What the study's rater-facing materials say it is: the institution, a title, and its terms.

The title is neutral on purpose. It must not say the content is system-generated or made by a
framework, or a rater could judge for or against it; the dissertation's own title appears
only in the dissertation.
"""

from __future__ import annotations

from collections.abc import Mapping

INSTITUTION_NAME = "University of Lagos"
STUDY_TITLE = "A research study of revision-note quality"

#: The rubric's dimensions as raters read them, by ``criterion_id``. The raters are maths
#: teachers, not researchers; the technical labels of H1_RUBRIC and H2_RUBRIC stay the names
#: in the dataset and the dissertation, so these may be reworded freely.
RATER_TERM_ALIASES: Mapping[str, str] = {
    # H1: the class-level revision note
    "objective_curriculum_alignment": "Covers the right topics",
    "taught_lesson_alignment": "Matches the taught lesson",
    "scope_conceptual_correctness": "On-topic and correct",
    "clarity_usefulness": "Clear and useful for students",
    # H2: the learner's version, as the H2 form words it
    "learner_state_suitability": "Fit for this learner",
    "scaffolding_appropriateness": "Teaching support",
    "challenge_calibration": "Challenge level",
    "misconception_support": "Misconception help",
    "objective_preservation": "Keeps the lesson goal",
}
