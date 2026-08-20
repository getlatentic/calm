"""The models this project calls, and what each one needs.

Two wire formats, and litellm picks by the provider prefix: ``openai/<id>`` speaks OpenAI
chat completions to whatever ``api_base`` is set, ``anthropic/<id>`` speaks Anthropic
messages to it. Everything we use is reachable one of those two ways — Bedrock mantle
serves both, DeepSeek serves the OpenAI one — so ``deepseek/`` and ``bedrock/`` as
providers are gone.

That is why the quirks live here rather than in a prefix check. They used to read
``model.startswith("deepseek/")``, and the moment DeepSeek was reached as
``openai/deepseek-v4-flash`` the check stopped firing and its ``response_format`` came
back — a run that would have failed at the first call. A quirk belongs to the model, not
to the spelling of its name.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Model:
    """One model: how to call it, what it answers to, and what it cannot take."""

    call_as: str
    """``provider/id``. The provider is the wire format; see the module docstring."""
    ids: frozenset[str]
    """Every id this model answers to, across providers. For the same-model guard."""
    drops_response_format: bool = False
    """Whether our json_schema ``response_format`` must not be sent.

    Two different reasons, one treatment. DeepSeek REJECTS it outright ("This
    response_format type is unavailable now") — a small typed schema passes and the
    nested section schema does not, so the gate is schema-shaped. Bedrock's OpenAI
    compatibility layer ACCEPTS it and does not enforce it, which is worse: gpt-oss then
    answers a ReAct turn in prose where dspy expects field markers and the adapter gives
    up. Either way the ChatAdapter's field-marker parsing carries structured output.
    """


MODELS: dict[str, Model] = {
    # Judge. The native Anthropic route, so structured output rides tool-use.
    "claude-sonnet-5": Model(
        call_as="anthropic/us.anthropic.claude-sonnet-5",
        ids=frozenset(
            {
                "anthropic/us.anthropic.claude-sonnet-5",
                "anthropic/anthropic.claude-sonnet-5",
                "openai/us.anthropic.claude-sonnet-5-v1:0",
                "openrouter/anthropic/claude-sonnet-5",
            }
        ),
    ),
    "claude-sonnet-4.5": Model(
        call_as="anthropic/us.anthropic.claude-sonnet-4-5",
        ids=frozenset(
            {
                "anthropic/us.anthropic.claude-sonnet-4-5",
                "openai/us.anthropic.claude-sonnet-4-5-v1:0",
                "openrouter/anthropic/claude-sonnet-4.5",
            }
        ),
    ),
    "claude-haiku-4.5": Model(
        call_as="anthropic/us.anthropic.claude-haiku-4-5-20251001-v1:0",
        ids=frozenset(
            {
                "anthropic/us.anthropic.claude-haiku-4-5-20251001-v1:0",
                "openai/us.anthropic.claude-haiku-4-5-20251001-v1:0",
                "openrouter/anthropic/claude-haiku-4.5",
            }
        ),
    ),
    # Generator now. Bedrock's compatibility layer accepts the schema without enforcing.
    "gpt-oss-120b": Model(
        call_as="openai/openai.gpt-oss-120b-1:0",
        ids=frozenset({"openai/openai.gpt-oss-120b-1:0", "openrouter/openai/gpt-oss-120b"}),
        drops_response_format=True,
    ),
    # Generator for the frozen run, on DeepSeek's own OpenAI-compatible endpoint.
    "deepseek-v4-flash": Model(
        call_as="openai/deepseek-v4-flash",
        ids=frozenset(
            {
                "openai/deepseek-v4-flash",
                "deepseek/deepseek-v4-flash",
                "openrouter/deepseek/deepseek-v4-flash",
            }
        ),
        drops_response_format=True,
    ),
}


def model_family(name: str) -> str | None:
    """Which model an id names, or None if nobody has recorded that id."""
    return next((family for family, model in MODELS.items() if name in model.ids), None)


def recorded(name: str) -> Model | None:
    """The record for an id, or None. Callers decide what an unknown model means."""
    family = model_family(name)
    return MODELS[family] if family else None


def call_as(family: str) -> str:
    """The id to call *family* by, on the wire format native to it."""
    if family not in MODELS:
        raise KeyError(f"no recorded ids for {family!r}. Known: {sorted(MODELS)}")
    return MODELS[family].call_as
