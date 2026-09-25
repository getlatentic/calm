"""The app's own writer: a model that fills a draft through the same MCP tools anyone uses.

It writes and revises parts; it never submits. The engine checks the draft is complete and
submits it, so what reaches a teacher is assembled by code, not by the model.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable

import dspy
from dspy.adapters.types.tool import convert_input_schema_to_tool_args
from mcp import Client
from mcp.types import TextContent, Tool

from app.infra.dspy_agent_loop import COMPLETED, run_agent_loop, termination_of
from app.shared.json_types import JsonObject

#: The tools the writer is given. Starting and submitting drafts is the engine's job.
WRITER_TOOLS = ("add_part", "revise_part", "read_draft")


class WriteContent(dspy.Signature):
    """Write every part of the draft with the tools: one part for each unit.

    Write from the lesson only, for the audience in the brief, and meet every requirement
    in the brief. Each part must match the part schema exactly. Call add_part once for each
    unit that has no part yet. When a tool reports an error, correct the part and call it
    again. With feedback from the teacher, change the parts it concerns with revise_part.
    Call read_draft to check that no unit is missing before you finish.
    """

    draft_id: str = dspy.InputField(desc="The draft every tool call names.")
    brief: dict[str, object] = dspy.InputField(
        desc="What to write, who it is for, and the requirements every part must meet."
    )
    part_schema: dict[str, object] = dspy.InputField(desc="The JSON Schema each part must match.")
    units: list[dict[str, object]] = dspy.InputField(
        desc="The units that each need one part; has_part says which are written."
    )
    lesson: dict[str, object] = dspy.InputField(
        desc="What the lesson teaches. Write only from this."
    )
    feedback: str = dspy.InputField(desc="The teacher's feedback to apply; empty for a new draft.")
    summary: str = dspy.OutputField(desc="One or two sentences on what you wrote or changed.")


class WriterStoppedError(RuntimeError):
    """The writer's loop ended without finishing."""


def text_of(result: object) -> str:
    content = getattr(result, "content", None) or []
    return "\n".join(block.text for block in content if isinstance(block, TextContent))


def _bridged(client: Client, tool: Tool, loop: asyncio.AbstractEventLoop) -> dspy.Tool:
    """An MCP tool the agent can call from its worker thread, on the client's own loop.

    A tool error comes back as text, so the model reads why a part was refused and fixes it.
    """
    args, arg_types, arg_desc = convert_input_schema_to_tool_args(tool.input_schema)

    def call(**arguments: object) -> str:
        future = asyncio.run_coroutine_threadsafe(client.call_tool(tool.name, arguments), loop)
        result = future.result()
        text = text_of(result)
        return f"ERROR: {text}" if result.is_error else text

    return dspy.Tool(
        call,
        name=tool.name,
        desc=tool.description or tool.name,
        args=args,
        arg_types=arg_types,
        arg_desc=arg_desc,
    )


async def run_tool_agent(
    client: Client,
    lm: dspy.BaseLM,
    signature: type[dspy.Signature],
    tool_names: tuple[str, ...],
    inputs: dict[str, object],
    *,
    max_iters: int,
    loop: Callable[..., dspy.Module] = dspy.ReActV2,
) -> dspy.Prediction:
    """Run ``signature`` as an agent over the named MCP tools; refuse a loop that gave up."""
    listed = await client.list_tools()
    running = asyncio.get_running_loop()
    tools = [_bridged(client, tool, running) for tool in listed.tools if tool.name in tool_names]
    result = await run_agent_loop(loop(signature, tools=tools, max_iters=max_iters), lm, inputs)
    if termination_of(result) not in (*COMPLETED, "n/a"):
        raise WriterStoppedError(f"the writer stopped: {termination_of(result)}")
    return result


class EngineWriter:
    def __init__(self, lm: dspy.BaseLM, *, loop: Callable[..., dspy.Module] = dspy.ReActV2) -> None:
        self._lm = lm
        self._loop = loop

    async def write(
        self, client: Client, draft: JsonObject, lesson: JsonObject, *, feedback: str
    ) -> str:
        """Fill the draft through ``client``. Returns the writer's summary of what it did."""
        units = draft["units"]
        result = await run_tool_agent(
            client,
            self._lm,
            WriteContent,
            WRITER_TOOLS,
            {
                "draft_id": draft["draft_id"],
                "brief": draft["brief"],
                "part_schema": draft["part_schema"],
                "units": units,
                "lesson": lesson,
                "feedback": feedback,
            },
            max_iters=2 * len(units) + 4,
            loop=self._loop,
        )
        return str(getattr(result, "summary", "") or "")
