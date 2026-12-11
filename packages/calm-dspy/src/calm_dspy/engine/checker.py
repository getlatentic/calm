"""A second reader for a finished draft: it checks each part against the brief it was written to.

A writer that wrote a wrong step reads its own step as right; a reader that must work every
calculation and construction again, and read the part against each requirement and skill rule
of the brief, catches what the writer did not. The brief is the type's own, so the rules the
reader enforces belong to the plugin, not to the engine. What it finds goes back to the writer
to correct, like any issue.
"""

from __future__ import annotations

import asyncio

import dspy
from calm.json_types import JsonObject


class CheckPart(dspy.Signature):
    """Check one part of a draft against the brief, as the teacher who reads it would.

    The brief holds the requirements the part must meet and the skills it is written with.
    First, work every calculation, every answer and every construction step through yourself,
    and read every drawing's TikZ against its caption. List each real error: a false
    statement, a wrong line of working or answer, a construction step that cannot work as
    written, a drawing that does not show what its caption says, or a reference to a diagram,
    figure or picture ("as shown") that the part does not draw.
    Then read the part once for each requirement of the brief and each rule of a skill the
    brief gives, where it applies, wording and layout rules included, and list each place the
    part breaks one: quote the requirement or rule, say where in the part it is broken and
    what is right instead. Judge a part only by the brief's own requirements and rules, and
    never by a preference of your own.
    The app has already checked the part against unit.part_schema: every field the schema
    requires is there, and each holds its type. So never report a field as missing, extra or
    of the wrong type, and never ask the part for a field its part_schema does not have.
    The draft is written in several parts; unit.other_parts names the others and the fields
    each holds. A requirement about the lesson as a whole, such as its objectives, core steps,
    check questions or total minutes, is met across all the parts, so judge this part only by
    what it holds.
    Return an empty list when the part has no errors and breaks no requirement or rule.
    """

    brief: dict[str, object] = dspy.InputField(
        desc="What the part is for and must meet, with the skills it is written with."
    )
    unit: dict[str, object] = dspy.InputField(
        desc=(
            "The unit the part covers, as the lesson has it, the JSON Schema its part was"
            " checked against, and the draft's other parts."
        )
    )
    part: dict[str, object] = dspy.InputField(desc="The part to check.")
    errors: list[str] = dspy.OutputField(
        desc="Each real error or broken requirement or rule, where it is, and the correction."
    )


class PartChecker:
    def __init__(self, lm: dspy.BaseLM) -> None:
        self._check = dspy.ChainOfThought(CheckPart)
        self._lm = lm

    async def errors(
        self, brief: JsonObject, unit: dict[str, object], part: JsonObject
    ) -> list[str]:
        """The part's real errors; empty when it has none."""

        def check() -> list[str]:
            with dspy.context(lm=self._lm):
                result = self._check(brief=brief, unit=unit, part=part)
            return [
                str(error) for error in getattr(result, "errors", []) or [] if str(error).strip()
            ]

        return await asyncio.to_thread(check)
