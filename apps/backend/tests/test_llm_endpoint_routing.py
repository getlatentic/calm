"""Where a role's requests are actually sent, and which id they name.

Both halves have been wrong in a way no unit test would have caught, because both look
right until a real call is made:

- The judge was pointed at ``<host>/v1`` for the Anthropic protocol. litellm appends
  ``/v1/messages`` to what it is given, so the request went to ``/v1/v1/messages`` and
  came back 404 — read as a dead endpoint, not as a base URL with one segment too many.
- Two of five model ids were the AWS console's spelling rather than the endpoint's
  (``us.anthropic.claude-sonnet-5``, ``openai.gpt-oss-120b-1:0``). Neither is served.

Nothing here calls out. The path arithmetic and the declared ids are what these pin;
``endpoint --check`` and ``endpoint --callable`` verify the rest against the live host.
"""

from __future__ import annotations

import pytest
from calm_dspy.models.lm import configured_model

MANTLE = "https://bedrock-mantle.us-east-1.api.aws"


def test_opencode_turns_deepseeks_thinking_off_and_leaves_other_models_alone() -> None:
    from app.domains.content_engine.infrastructure.harness.opencode_session import Model

    def models(model_id: str) -> dict[str, object]:
        provider = Model(model_id, "https://example.test/v1", "k").provider()
        listed = provider["models"]
        assert isinstance(listed, dict)
        return listed

    assert models("deepseek-v4-flash")["deepseek-v4-flash"] == {
        "name": "deepseek-v4-flash",
        "tool_call": True,
        "temperature": True,
        "options": {"thinking": {"type": "disabled"}},
    }
    assert "options" not in models("openai.gpt-oss-120b")["openai.gpt-oss-120b"]


def test_the_engine_runs_deepseek_and_the_studys_generator_stays_on_gpt_oss(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.domains.content_engine.infrastructure.harness.models import generator_route

    monkeypatch.delenv("ENGINE_MODEL", raising=False)
    monkeypatch.delenv("GENERATOR_MODEL", raising=False)
    monkeypatch.setenv("DEEPSEEK_API_KEY", "deepseek-key")

    assert generator_route() == (
        "deepseek-v4-flash",
        "https://api.deepseek.com/v1",
        "deepseek-key",
    )
    assert configured_model("generator") == "openai/openai.gpt-oss-120b"


def test_a_machine_without_deepseek_points_the_engine_at_bedrock_by_its_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.domains.content_engine.infrastructure.harness.models import generator_route

    monkeypatch.setenv("ENGINE_MODEL", "openai/openai.gpt-oss-120b")
    monkeypatch.setenv("BEDROCK_MANTLE_API_KEY", "mantle-key")

    assert generator_route() == ("openai.gpt-oss-120b", f"{MANTLE}/v1", "mantle-key")
