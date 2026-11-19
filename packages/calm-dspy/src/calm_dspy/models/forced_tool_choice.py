"""An LM that turns a model's thinking off for the calls that force one tool.

DeepSeek's thinking mode answers 400 "Thinking mode does not support this tool_choice"
to a request that names the tool to call, and thinking is on by default. ReActV2 names
``submit`` when a loop reaches ``max_iters``, so on DeepSeek every such loop lost its
section. The same request is a 200 with ``thinking`` disabled (measured against
api.deepseek.com on 2026-11-03). Calls that leave the choice to the model are sent as
they are.
"""

from __future__ import annotations

from typing import Any

import dspy

THINKING_OFF = {"thinking": {"type": "disabled"}}


def _forces_a_tool(kwargs: dict[str, Any]) -> bool:
    return isinstance(kwargs.get("tool_choice"), dict)


def _thinking_off(kwargs: dict[str, Any]) -> dict[str, Any]:
    if not _forces_a_tool(kwargs):
        return kwargs
    return {**kwargs, "extra_body": {**(kwargs.get("extra_body") or {}), **THINKING_OFF}}


class ThinkingOffWhenForcedLM(dspy.LM):
    """``dspy.LM``, with thinking disabled on a call whose ``tool_choice`` names a tool."""

    def forward(
        self, prompt: str | None = None, messages: list[Any] | None = None, **kwargs: Any
    ) -> Any:
        return super().forward(prompt=prompt, messages=messages, **_thinking_off(kwargs))

    async def aforward(
        self, prompt: str | None = None, messages: list[Any] | None = None, **kwargs: Any
    ) -> Any:
        return await super().aforward(prompt=prompt, messages=messages, **_thinking_off(kwargs))
