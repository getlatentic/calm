"""Generate graded multiple-choice exit-ticket questions from a lesson plan.

Produces one or more MCQs per lesson objective so a student can take a REAL
assessment (not a self-rating) before their study pack. Each question carries the
lesson_objective_id it assesses, so grading yields per-objective mastery — the
objective-indexed learner state that drives P1 personalisation.
"""

from __future__ import annotations

import logging

import dspy
from pydantic import BaseModel, ConfigDict, Field

from app.config import CONFIG

OPTION_KEYS = ("A", "B", "C", "D")


class GeneratedOption(BaseModel):
    model_config = ConfigDict(extra="ignore")
    key: str = ""
    text: str = ""


class GeneratedItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    stem: str = ""
    options: list[GeneratedOption] = Field(default_factory=list)
    correct_option: str = ""
    difficulty: str | None = None


class GeneratedItemSet(BaseModel):
    model_config = ConfigDict(extra="ignore")
    items: list[GeneratedItem] = Field(default_factory=list)


class GenerateExitTicketItemsSignature(dspy.Signature):
    """Write short multiple-choice check questions for ONE lesson objective.

    Each question has a clear stem, exactly four options keyed A-D, and one correct
    option key. Questions must be answerable from the lesson content, age-appropriate
    for the grade, and test the objective directly (not trivia). Vary difficulty.
    """

    subject: str = dspy.InputField(desc="Subject and grade context.")
    objective_text: str = dspy.InputField(desc="The lesson objective to assess.")
    lesson_context: str = dspy.InputField(
        desc="Relevant lesson content/worked examples for grounding the questions."
    )
    item_count: int = dspy.InputField(desc="How many MCQs to write for this objective.")
    output: GeneratedItemSet = dspy.OutputField(desc="The MCQs for this objective.")


class ExitTicketItemGenerator:
    """Generates MCQs per lesson objective (one ChainOfThought call per objective)."""

    def __init__(self) -> None:
        self.lm = dspy.LM(model=CONFIG.dspy_model)
        self.generate = dspy.ChainOfThought(GenerateExitTicketItemsSignature)
        self.logger = logging.getLogger(__name__)

    async def generate_for_objective(
        self,
        *,
        subject: str,
        objective_text: str,
        lesson_context: str,
        item_count: int = 2,
    ) -> list[GeneratedItem]:
        """Return validated MCQs for one objective; empty list on failure (caller skips)."""
        try:
            with dspy.settings.context(lm=self.lm):
                result = await self.generate.acall(
                    subject=subject,
                    objective_text=objective_text,
                    lesson_context=lesson_context[:4000],
                    item_count=item_count,
                )
            return [item for item in result.output.items if _is_valid_item(item)]
        except Exception:
            self.logger.exception(
                "exit_ticket_item_generation_failed",
                extra={"objective_text": objective_text[:80]},
            )
            return []


def _is_valid_item(item: GeneratedItem) -> bool:
    """A usable MCQ: non-empty stem, >=2 options, a correct key that exists."""
    if not item.stem.strip() or len(item.options) < 2:
        return False
    keys = {option.key.strip().upper() for option in item.options if option.text.strip()}
    return bool(keys) and item.correct_option.strip().upper() in keys


def normalise_options(item: GeneratedItem) -> tuple[dict[str, str], str]:
    """Re-key an item's options to A-D order and return (options, correct_key)."""
    cleaned = [option for option in item.options if option.text.strip()]
    correct_index = next(
        (
            index
            for index, option in enumerate(cleaned)
            if option.key.strip().upper() == item.correct_option.strip().upper()
        ),
        0,
    )
    options: dict[str, str] = {}
    correct_key = OPTION_KEYS[0]
    for index, option in enumerate(cleaned[: len(OPTION_KEYS)]):
        key = OPTION_KEYS[index]
        options[key] = option.text.strip()
        if index == correct_index:
            correct_key = key
    return options, correct_key
