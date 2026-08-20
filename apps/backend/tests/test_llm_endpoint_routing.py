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

from app.infra.dspy_lm import _host_root, custom_endpoint, wire_format
from app.infra.llm_models import MODELS, hosted_at, model_family

MANTLE = "https://bedrock-mantle.us-east-1.api.aws"


@pytest.mark.parametrize(
    "pasted",
    [
        MANTLE,
        f"{MANTLE}/",
        f"{MANTLE}/v1",
        f"{MANTLE}/v1/chat/completions",
        f"{MANTLE}/anthropic",
        f"{MANTLE}/anthropic/v1/messages",
        f"{MANTLE}/v1/responses",
    ],
)
def test_any_shape_a_console_hands_out_reduces_to_the_host(pasted: str) -> None:
    """An operator pastes whatever the console showed them; all of it is the same host."""
    assert _host_root(pasted) == MANTLE


@pytest.mark.parametrize(
    ("provider", "model", "expected"),
    [
        ("openai", "openai.gpt-oss-120b", f"{MANTLE}/v1"),
        ("anthropic", "anthropic.claude-sonnet-5", f"{MANTLE}/anthropic"),
    ],
)
def test_each_wire_format_gets_its_own_base(
    monkeypatch: pytest.MonkeyPatch, provider: str, model: str, expected: str
) -> None:
    """The two protocols do NOT share a base, which is what the 404 was.

    litellm appends the rest — ``/chat/completions`` or ``/v1/messages`` — so the base
    must stop one segment earlier for Anthropic than the OpenAI-shaped URL suggests.
    """
    monkeypatch.setenv("GENERATOR_API_BASE", f"{MANTLE}/v1")
    monkeypatch.setenv("GENERATOR_API_KEY", "k")
    monkeypatch.setenv("GENERATOR_PROVIDER", provider)
    monkeypatch.setenv("GENERATOR_MODEL", model)
    assert wire_format("generator") == provider
    assert custom_endpoint("generator")["api_base"] == expected


def test_the_judge_inherits_the_host_but_not_the_protocol(monkeypatch: pytest.MonkeyPatch) -> None:
    """One host, two roles, two formats — the usual case, and the one that broke."""
    monkeypatch.setenv("GENERATOR_API_BASE", f"{MANTLE}/v1")
    monkeypatch.setenv("GENERATOR_API_KEY", "k")
    monkeypatch.setenv("GENERATOR_PROVIDER", "openai")
    monkeypatch.setenv("GENERATOR_MODEL", "openai.gpt-oss-120b")
    monkeypatch.delenv("JUDGE_API_BASE", raising=False)
    monkeypatch.delenv("JUDGE_API_KEY", raising=False)
    monkeypatch.setenv("JUDGE_PROVIDER", "anthropic")
    monkeypatch.setenv("JUDGE_MODEL", "anthropic.claude-sonnet-5")
    assert custom_endpoint("generator")["api_base"] == f"{MANTLE}/v1"
    assert custom_endpoint("judge") == {"api_base": f"{MANTLE}/anthropic", "api_key": "k"}


def test_deepseek_takes_the_same_two_paths(monkeypatch: pytest.MonkeyPatch) -> None:
    """The frozen run's host, which is why one rule covers both rather than a special case."""
    monkeypatch.setenv("GENERATOR_API_KEY", "k")
    monkeypatch.setenv("GENERATOR_MODEL", "deepseek-v4-flash")
    for provider, expected in (("openai", "/v1"), ("anthropic", "/anthropic")):
        monkeypatch.setenv("GENERATOR_API_BASE", "https://api.deepseek.com/v1")
        monkeypatch.setenv("GENERATOR_PROVIDER", provider)
        assert custom_endpoint("generator")["api_base"] == "https://api.deepseek.com" + expected


def test_every_declared_call_as_is_one_of_the_ids_it_answers_to() -> None:
    """A ``call_as`` outside its own ``ids`` would defeat the same-model guard."""
    for family, model in MODELS.items():
        assert model.call_as in model.ids, family
        assert model_family(model.call_as) == family


def test_each_model_is_declared_on_exactly_one_host() -> None:
    """``hosted_at`` selects by substring, so two hosts sharing a token would double-count."""
    for base, expected in (
        (f"{MANTLE}/v1", {"claude-sonnet-5", "claude-haiku-4.5", "gpt-oss-120b"}),
        ("https://api.deepseek.com/v1", {"deepseek-v4-flash"}),
        ("https://openrouter.ai/api/v1", {"claude-sonnet-4.5"}),
    ):
        assert set(hosted_at(base)) == expected


def test_an_explicit_judge_model_moves_the_base_with_it(monkeypatch: pytest.MonkeyPatch) -> None:
    """``--judge-model`` overrides the model, so it has to override the path too.

    Reachable from the CLI as documented: an OpenAI-shaped judge against an Anthropic
    ``JUDGE_PROVIDER`` was posted to ``/anthropic/chat/completions`` and 404'd.
    """
    monkeypatch.setenv("GENERATOR_API_BASE", f"{MANTLE}/v1")
    monkeypatch.setenv("GENERATOR_API_KEY", "k")
    monkeypatch.setenv("JUDGE_PROVIDER", "anthropic")
    monkeypatch.setenv("JUDGE_MODEL", "anthropic.claude-sonnet-5")
    monkeypatch.delenv("JUDGE_API_BASE", raising=False)
    monkeypatch.delenv("JUDGE_API_KEY", raising=False)
    assert custom_endpoint("judge")["api_base"] == f"{MANTLE}/anthropic"
    assert custom_endpoint("judge", "openai/zai.glm-5")["api_base"] == f"{MANTLE}/v1"
