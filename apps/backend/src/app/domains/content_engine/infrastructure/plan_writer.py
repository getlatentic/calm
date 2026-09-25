"""The app's own plan writer: a model that turns a teacher's document into a lesson plan.

It works on the plan like a file through the plan tools, and fixes what the checks report.
It never submits: the engine submits a plan once no check stops it.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import dspy
from mcp import Client

from app.domains.content_engine.infrastructure.writer import run_tool_agent
from app.shared.json_types import JsonObject

#: The tools the plan writer is given. Opening and submitting the draft is the engine's job.
PLAN_WRITER_TOOLS = ("read_plan_draft", "write_plan_draft", "edit_plan_draft")


class ImportLessonPlan(dspy.Signature):
    """Turn the teacher's document into this lesson's plan, written with the tools.

    Write the plan from the document only: keep the teacher's objectives, steps, timings,
    activities, examples and questions, in their words and order. Where the document leaves
    out something the rules require, add the least that meets the rule and stays true to the
    document. Map every lesson objective to one of the curriculum objectives by its ID. Write
    the whole plan with write_plan_draft, then fix every reported issue, with edit_plan_draft
    for one place or write_plan_draft for many. Finish when the plan has no issues.
    """

    draft_id: str = dspy.InputField(desc="The plan every tool call names.")
    document: str = dspy.InputField(desc="The teacher's lesson plan, as they wrote it.")
    lesson: dict[str, Any] = dspy.InputField(desc="The lesson the plan is for.")
    curriculum_objectives: list[dict[str, Any]] = dspy.InputField(
        desc="The lesson's curriculum objectives; each lesson objective maps to one by ID."
    )
    rules: list[str] = dspy.InputField(desc="The rules every plan must follow.")
    plan_schema: dict[str, Any] = dspy.InputField(desc="The JSON Schema of the plan.")
    summary: str = dspy.OutputField(
        desc="One or two sentences on how the plan follows the document."
    )


class PlanWriter:
    def __init__(self, lm: dspy.BaseLM, *, loop: Callable[..., dspy.Module] = dspy.ReActV2) -> None:
        self._lm = lm
        self._loop = loop

    async def write(self, client: Client, draft: JsonObject) -> str:
        """Write the plan through ``client``. Returns the writer's summary."""
        result = await run_tool_agent(
            client,
            self._lm,
            ImportLessonPlan,
            PLAN_WRITER_TOOLS,
            {
                "draft_id": draft["draft_id"],
                "document": draft["source"],
                "lesson": draft["lesson"],
                "curriculum_objectives": draft["curriculum_objectives"],
                "rules": draft["rules"],
                "plan_schema": draft["plan_schema"],
            },
            max_iters=16,
            loop=self._loop,
        )
        return str(getattr(result, "summary", "") or "")
