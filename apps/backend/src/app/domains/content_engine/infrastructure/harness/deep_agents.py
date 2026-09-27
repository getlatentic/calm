"""The writer and checker on DeepAgents: LangGraph's agent loop with native tool calls.

DeepAgents gives every agent file-system tools and a subagent tool. They are taken out, so
the model is offered exactly the DSPy writer's tools and the loop is the only difference.
"""

from __future__ import annotations

import typing
from collections.abc import Sequence

from deepagents import (
    FsToolName,
    GeneralPurposeSubagentProfile,
    HarnessProfile,
    create_deep_agent,
    register_harness_profile,
)
from langchain.agents.middleware import ModelCallLimitMiddleware
from langchain.agents.middleware.model_call_limit import ModelCallLimitExceededError
from langchain.agents.structured_output import ToolStrategy
from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import BaseTool, StructuredTool
from langchain_openai import ChatOpenAI
from langgraph.errors import GraphRecursionError
from mcp import Client
from mcp.types import Tool
from pydantic import BaseModel, Field

from app.domains.content_engine.infrastructure.checker import CheckPart
from app.domains.content_engine.infrastructure.harness.brief import (
    CHECKER_PROMPT,
    WRITER_PROMPT,
    checker_message,
    turns_for,
    writer_message,
)
from app.domains.content_engine.infrastructure.writer import (
    WRITER_TOOLS,
    WriterStoppedError,
    text_of,
)
from app.shared.json_types import JsonObject

#: DeepAgents' own tools, none of which the DSPy writer has.
BUILT_IN_TOOLS = frozenset({*typing.get_args(FsToolName), "task", "write_todos"})


def _only_our_tools(model: ChatOpenAI) -> None:
    register_harness_profile(
        f"openai:{model.model_name}",
        HarnessProfile(
            excluded_tools=BUILT_IN_TOOLS,
            general_purpose_subagent=GeneralPurposeSubagentProfile(enabled=False),
        ),
    )


def _bridged(client: Client, tool: Tool) -> StructuredTool:
    """An MCP tool as LangChain calls it; a refusal comes back as text the model can fix."""

    async def call(**arguments: object) -> str:
        result = await client.call_tool(tool.name, dict(arguments))
        text = text_of(result)
        return f"ERROR: {text}" if result.is_error else text

    return StructuredTool(
        name=tool.name,
        description=tool.description or tool.name,
        args_schema=tool.input_schema,
        coroutine=call,
    )


class DeepAgentsWriter:
    def __init__(self, model: ChatOpenAI, callbacks: Sequence[BaseCallbackHandler] = ()) -> None:
        """``callbacks`` see every model call, such as a log of its tokens."""
        _only_our_tools(model)
        self._model = model
        self._config: RunnableConfig = {"callbacks": list(callbacks)}

    async def write(
        self, client: Client, draft: JsonObject, lesson: JsonObject, *, feedback: str
    ) -> str:
        """Fill the draft through ``client``. Returns the writer's summary of what it did."""
        listed = await client.list_tools()
        tools: list[BaseTool] = [
            _bridged(client, t) for t in listed.tools if t.name in WRITER_TOOLS
        ]
        limit = ModelCallLimitMiddleware(run_limit=turns_for(draft), exit_behavior="error")
        agent = create_deep_agent(
            self._model, tools, system_prompt=WRITER_PROMPT, middleware=[limit]
        )
        message = HumanMessage(writer_message(draft, lesson, feedback))
        try:
            result = await agent.ainvoke({"messages": [message]}, self._config)
        except (ModelCallLimitExceededError, GraphRecursionError) as error:
            raise WriterStoppedError(f"the writer stopped: {error}") from error
        last = result["messages"][-1]
        return last.text if isinstance(last, AIMessage) else ""


class Verdict(BaseModel):
    errors: list[str] = Field(
        description=str(CheckPart.output_fields["errors"].json_schema_extra["desc"])
    )


class DeepAgentsChecker:
    def __init__(self, model: ChatOpenAI, callbacks: Sequence[BaseCallbackHandler] = ()) -> None:
        """``callbacks`` see every model call, such as a log of its tokens."""
        _only_our_tools(model)
        self._model = model
        self._config: RunnableConfig = {"callbacks": list(callbacks)}

    async def errors(
        self, brief: JsonObject, unit: dict[str, object], part: JsonObject
    ) -> list[str]:
        """The part's real errors; empty when it has none."""
        agent = create_deep_agent(
            self._model, [], system_prompt=CHECKER_PROMPT, response_format=ToolStrategy(Verdict)
        )
        message = HumanMessage(checker_message(brief, unit, part))
        result = await agent.ainvoke({"messages": [message]}, self._config)
        verdict = result.get("structured_response")
        found = verdict.errors if isinstance(verdict, Verdict) else []
        return [error for error in found if error.strip()]
