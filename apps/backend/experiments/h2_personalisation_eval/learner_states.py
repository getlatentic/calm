"""Objective-indexed learner state from marked constructed-response scripts.

The rule is the study's D-series decision, applied literally: what a learner knows is
identified from the SCRIPTS, never from the plan, and only objectives with evidence
get a state at all — the personaliser keeps the base section wherever the dict has no
entry, which is the designed fallback rather than an accident.

Nothing here interprets. Mastery is a count over the questions the teacher actually
marked ("unmarked" is excluded from both sides of the fraction). Evidence carries the
question, the attested answer where one exists, and the learner's own final working,
verbatim and flattened — no misconception is coded, because these are constructed
responses and no coding of them has been done. The evidence schema is MCQ-shaped;
its ``options`` dict is left empty and drops out of the prompt as hollow.

Bands follow the production thresholds (learner_state.domain.models):
remediate < 0.50 <= reinforce < 0.75 <= extend.
"""

from __future__ import annotations

from app.domains.artefacts.types.post_class_review_pack.application.request.schemas import (
    AnswerEvidenceItem,
    ObjectiveLearnerState,
)
from experiments.h2_personalisation_eval.students import Classwork, StudentScript

#: The most working the evidence field carries per question. Long chains flatten badly
#: and the final line is the answer the mark was given against.
_WORKING_CAP = 320


def _flatten(working: str) -> str:
    lines = [" ".join(line.split()) for line in working.splitlines() if line.strip()]
    text = "  ".join(lines)
    return text if len(text) <= _WORKING_CAP else "… " + text[-_WORKING_CAP:]


def _band(correct: int, marked: int) -> str:
    share = correct / marked
    if share < 0.50:
        return "remediate"
    if share < 0.75:
        return "reinforce"
    return "extend"


def states_for(classwork: Classwork, student: StudentScript) -> dict[str, ObjectiveLearnerState]:
    """One state per objective the student has marked evidence for."""
    by_objective: dict[str, list] = {}
    for response in student.responses:
        question = classwork.questions[response.n]
        by_objective.setdefault(question.objective, []).append((question, response))

    states: dict[str, ObjectiveLearnerState] = {}
    for objective, pairs in by_objective.items():
        marked = [(q, r) for q, r in pairs if r.mark != "unmarked"]
        if not marked:
            continue
        correct = sum(1 for _, r in marked if r.mark == "correct")
        evidence = [
            AnswerEvidenceItem(
                question=q.text,
                options={},
                correct_option=q.answer or "",
                student_choice=_flatten(r.working) or "(no working captured)",
                chosen_option_misconception=None,
            )
            for q, r in marked
            if r.mark == "incorrect"
        ]
        states[objective] = ObjectiveLearnerState(
            lesson_objective_id=objective,
            mastery_band=_band(correct, len(marked)),
            mastery=(
                f"{correct} of {len(marked)} marked classwork questions correct"
                + ("" if student.capture_complete else " (capture incomplete)")
            ),
            confidence=None,
            perceived_difficulty=None,
            misconception=None,
            evidence_items=evidence,
        )
    return states
