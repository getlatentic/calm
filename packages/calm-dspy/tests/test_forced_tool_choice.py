"""Only a call that names its tool is sent with the model's thinking turned off."""

from __future__ import annotations

from typing import Any

import pytest

from calm_dspy.models import forced_tool_choice
from calm_dspy.models.forced_tool_choice import ThinkingOffWhenForcedLM
from calm_dspy.models.lm import lm_for

FORCED = {"type": "function", "function": {"name": "submit"}}


@pytest.fixture
def sent(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []

    def forward(self: object, prompt: object = None, messages: object = None, **kwargs: Any):
        calls.append(kwargs)

    monkeypatch.setattr(forced_tool_choice.dspy.LM, "forward", forward)
    return calls


def test_a_forced_tool_call_goes_with_thinking_disabled(sent: list[dict[str, Any]]) -> None:
    lm = ThinkingOffWhenForcedLM(model="openai/deepseek-v4-flash")

    lm.forward(messages=[], tool_choice=FORCED, extra_body={"kept": True})
    lm.forward(messages=[], tool_choice="auto")
    lm.forward(messages=[])

    assert sent[0]["extra_body"] == {"kept": True, "thinking": {"type": "disabled"}}
    assert "extra_body" not in sent[1]
    assert "extra_body" not in sent[2]


def test_on_responses_a_forced_call_turns_reasoning_off(sent: list[dict[str, Any]]) -> None:
    lm = ThinkingOffWhenForcedLM(model="openai/deepseek-v4-flash", model_type="responses")

    lm.forward(messages=[], tool_choice=FORCED)

    assert sent[0]["extra_body"] == {"reasoning": {"effort": "none"}}


def test_deepseek_flash_is_built_with_it(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key-not-a-real-one")
    monkeypatch.setenv("BEDROCK_MANTLE_API_KEY", "test-key-not-a-real-one")

    assert isinstance(lm_for("openai/deepseek-v4-flash"), ThinkingOffWhenForcedLM)
    assert not isinstance(lm_for("openai/openai.gpt-oss-120b"), ThinkingOffWhenForcedLM)
