"""An LM that turns a model's thinking off for the calls that force one tool.

DeepSeek's thinking mode answers 400 "Thinking mode does not support this tool_choice" to a
request that names the tool to call, and thinking is on by default. ReActV2 names ``submit``
when a loop reaches ``max_iters``, so on DeepSeek every such loop lost its section. Each
endpoint turns thinking off its own way, measured against api.deepseek.com:

- chat completions: ``thinking: {"type": "disabled"}`` (2026-11-03);
- ``/responses``: ``reasoning: {"effort": "none"}``, which answers the forced ``function_call``;
  ``thinking`` there is ignored and the request is still refused (2026-11-19).

Calls that leave the choice to the model are sent as they are.
"""

from __future__ import annotations

from typing import Any

import dspy

#: What turns thinking off, by the endpoint the call goes to.
THINKING_OFF: dict[str, dict[str, Any]] = {
    "chat": {"thinking": {"type": "disabled"}},
    "responses": {"reasoning": {"effort": "none"}},
}


def _forces_a_tool(kwargs: dict[str, Any]) -> bool:
    return isinstance(kwargs.get("tool_choice"), dict)


def _thinking_off(kwargs: dict[str, Any], model_type: str) -> dict[str, Any]:
    if not _forces_a_tool(kwargs):
        return kwargs
    off = THINKING_OFF["responses" if model_type == "responses" else "chat"]
    return {**kwargs, "extra_body": {**(kwargs.get("extra_body") or {}), **off}}


class ThinkingOffWhenForcedLM(dspy.LM):
    """``dspy.LM``, with thinking turned off on a call whose ``tool_choice`` names a tool."""

    def forward(
        self, prompt: str | None = None, messages: list[Any] | None = None, **kwargs: Any
    ) -> Any:
        sent = _thinking_off(kwargs, self.model_type)
        return super().forward(prompt=prompt, messages=messages, **sent)

    async def aforward(
        self, prompt: str | None = None, messages: list[Any] | None = None, **kwargs: Any
    ) -> Any:
        sent = _thinking_off(kwargs, self.model_type)
        return await super().aforward(prompt=prompt, messages=messages, **sent)
