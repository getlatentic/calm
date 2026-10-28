"""What a learner revising alone needs in a section, so a thin one goes back to the writer."""

from __future__ import annotations

import json

from app.domains.artefacts.types.post_class_review_pack.domain.generation_policy import (
    MIN_EXPLANATION_CHARS,
)
from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject
from app.shared.note_text import (
    FALSE_SIZE_RULE_FIX,
    corrects_itself,
    states_false_size_rule,
    text_chars,
)
from app.shared.rounding_text import wrong_roundings

MIN_WORKED_EXAMPLES = 2
MIN_PRACTICE_QUESTIONS = 3


def _items(part: JsonObject, name: str) -> list[JsonObject]:
    value = part.get(name)
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _stem(question: object) -> str:
    return " ".join(str(question).lower().split())


def _faults(part: JsonObject) -> list[str]:
    faults: list[str] = []
    explained = text_chars(part.get("explanation"))
    if explained < MIN_EXPLANATION_CHARS:
        faults.append(
            f"the explanation holds {explained} characters; state the rule or idea in full, "
            "with its reason and a short instance, until a learner can revise from it alone"
        )
    if len(_items(part, "worked_examples")) < MIN_WORKED_EXAMPLES:
        faults.append(f"give at least {MIN_WORKED_EXAMPLES} worked examples, from simple to harder")
    questions = [item.get("question") for item in _items(part, "practice")]
    if len(questions) < MIN_PRACTICE_QUESTIONS:
        faults.append(
            f"give at least {MIN_PRACTICE_QUESTIONS} practice questions, each with its answer "
            "and a worked solution where the answer alone would not show the method"
        )
    if len({_stem(question) for question in questions}) < len(questions):
        faults.append("two practice questions are the same; vary what each one asks")
    problems = {_stem(item.get("problem")) for item in _items(part, "worked_examples")}
    if any(_stem(question) in problems for question in questions):
        faults.append(
            "a practice question is a worked example again; change its numbers or what it asks"
        )
    if states_false_size_rule(json.dumps(part, ensure_ascii=False)):
        faults.append(FALSE_SIZE_RULE_FIX)
    faults.extend(wrong_roundings(json.dumps(part, ensure_ascii=False)))
    if corrects_itself(json.dumps(part, ensure_ascii=False)):
        faults.append(
            "the text leaves a second thought in it ('Wait', 'Actually, we made a mistake'): "
            "work it out first and write only the corrected version"
        )
    return faults


def revision_note_issues(draft: Draft) -> list[str]:
    """One line for each fault of each written section."""
    return [f"{unit.unit_id}: {fault}" for unit, part in draft.written() for fault in _faults(part)]
