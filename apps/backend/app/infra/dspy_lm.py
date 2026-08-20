"""Build the shared DSPy LM, with OpenRouter provider routing.

Centralised so the API process (``app.main``) and the Celery worker
(``app.infra.celery_app``) construct identical LMs instead of two drifting
``dspy.LM(...)`` call sites.

``require_parameters`` tells OpenRouter to route only to providers that support
every parameter in the request — including our structured-output JSON schema.
Some providers (observed: Cerebras) reject schemas containing ``minLength`` with
``wrong_api_format``, which surfaced as an intermittent generation failure when
OpenRouter happened to route there. Requiring parameter support makes OpenRouter
skip such providers instead. Only applied to ``openrouter/`` models, since the
``provider`` routing block is OpenRouter-specific.
"""

from __future__ import annotations

import os
from typing import Any

import dspy

from app.config import CONFIG

# Per-LLM-call wall-clock cap (seconds). litellm's default is 6000s (100 min), so without
# this one hung provider request would pin the single ``--pool=solo`` Celery worker for that
# long, and a multi-call H1/H2 generation could exceed the broker ``visibility_timeout`` and
# be redelivered (a duplicate run). 300s is far above a healthy call (~15–30s), so it bounds
# the pathological case without failing legitimate generations: worst-case task wall-time is
# now ~timeout × calls (a few thousand seconds), comfortably under the 6h visibility_timeout.
LLM_REQUEST_TIMEOUT_SECONDS = 300

# gpt-oss-120b is served to us through a shared upstream pool that 429s with
# ``Retry-After: 59``. dspy's default of 3 retries backs off nowhere near that, so a
# transient limit killed a 40-minute experiment run outright. Eight rides out a
# minute-long window; the per-call timeout still bounds the pathological case.
LLM_RATE_LIMIT_RETRIES = 8


#: Wire formats litellm can be told to speak. The provider prefix is how it chooses, so
#: this is the same fact as the prefix rather than a second one: ``anthropic`` for
#: Anthropic models, ``openai`` for everything else on an OpenAI-compatible endpoint.
PROVIDERS = ("openai", "anthropic", "openrouter", "deepseek", "bedrock")


def configured_model(role: str) -> str:
    """``{ROLE}_MODEL`` with ``{ROLE}_PROVIDER`` in front, or "" when unset.

    Composed rather than duplicated: the provider IS the wire format litellm picks, so
    setting them separately keeps one source for each half. A model given with a prefix
    already ("anthropic/us.anthropic.claude-sonnet-5") is taken as-is, so either style
    works and neither can contradict itself.
    """
    model = os.environ.get(f"{role.upper()}_MODEL", "").strip()
    if not model:
        return ""
    if "/" in model:
        return model
    provider = os.environ.get(f"{role.upper()}_PROVIDER", "").strip().lower()
    if not provider:
        raise RuntimeError(
            f"{role.upper()}_MODEL is set without {role.upper()}_PROVIDER, and the "
            f"provider is how litellm picks the wire format. One of: {', '.join(PROVIDERS)}"
        )
    if provider not in PROVIDERS:
        raise RuntimeError(f"{role.upper()}_PROVIDER={provider!r} — expected one of {PROVIDERS}")
    return f"{provider}/{model}"


def active_model_name() -> str:
    """The model an LM built now would use — what a run records as its provenance.

    Harness arms set an override per process, so the configured model is not
    necessarily the one that answered.
    """
    return _MODEL_OVERRIDE or configured_model("generator") or CONFIG.dspy_model


#: Where each role's endpoint is configured. Two roles, because a judge and a generator
#: are two different models and may not live on the same host — Bedrock core and mantle
#: do not serve the same catalogue. The judge falls back to the generator's, which is the
#: normal case: one host, one key, both roles.
#:
#: The WIRE FORMAT is deliberately not here. litellm picks it from the model prefix —
#: ``anthropic/<id>`` or ``openai/<id>`` — and ``judge.MODELS`` records which prefix each
#: model takes. An env var saying "anthropic" beside a model id saying ``openai/…`` is two
#: sources for one fact, and the one that loses is whichever the reader did not check.
_ENDPOINT_ENV = {
    "generator": ("GENERATOR_API_BASE", "LLM_API_BASE", "BEDROCK_ENDPOINT"),
    "judge": ("JUDGE_API_BASE",),
}
_KEY_ENV = {
    "generator": ("GENERATOR_API_KEY", "LLM_API_KEY", "AWS_BEARER_TOKEN_BEDROCK"),
    "judge": ("JUDGE_API_KEY",),
}


def custom_endpoint(role: str = "generator") -> dict[str, str]:
    """The endpoint a *role* calls through, or empty when none is configured.

    AWS Bedrock serves an OpenAI-compatible ``/v1/chat/completions`` and an
    Anthropic-compatible ``/v1/messages`` on one host, so both roles usually share a base
    and a key and differ only in the model they name. Secrets stay in env; ``AppConfig``
    reads code defaults only, deliberately.

        GENERATOR_API_BASE=https://bedrock-mantle.us-east-1.api.aws/v1
        GENERATOR_API_KEY=<bedrock api key>
        # JUDGE_API_BASE / JUDGE_API_KEY only when the judge is somewhere else
    """
    base = next((os.environ[name] for name in _ENDPOINT_ENV[role] if os.environ.get(name)), "")
    if not base and role == "judge":
        return custom_endpoint("generator")
    if not base:
        return {}
    # Bedrock mantle speaks two protocols and hands out the full path for whichever you
    # asked for — `/v1/chat/completions` (OpenAI) or `/v1/messages` (Anthropic). litellm
    # wants the base it appends to, and picks the protocol from the model prefix:
    # `openai/<id>` or `anthropic/<id>`. Accept either URL rather than fail at the first
    # call with a 404 that reads like a bad model id.
    for suffix in ("/chat/completions", "/messages"):
        base = base.removesuffix(suffix)
    base = base.rstrip("/")
    key = next((os.environ[name] for name in _KEY_ENV[role] if os.environ.get(name)), "")
    if not key:
        raise RuntimeError(
            f"{role}: an endpoint is configured but no key. Set {_KEY_ENV[role][0]}. The "
            "AWS access key/secret pair is NOT used on this route — that is the native "
            "bedrock/ SigV4 path, which we do not take."
        )
    return {"api_base": base, "api_key": key}


def build_dspy_lm() -> dspy.LM:
    """The process-wide DSPy LM (model + provider routing + per-call timeout)."""
    model = active_model_name()
    kwargs: dict[str, Any] = {
        "timeout": LLM_REQUEST_TIMEOUT_SECONDS,
        "num_retries": LLM_RATE_LIMIT_RETRIES,
        **custom_endpoint(),
    }
    if model.startswith("openrouter/") and _PROVIDER_ROUTING:
        kwargs["extra_body"] = {"provider": dict(_PROVIDER_ROUTING)}
    if model.startswith("bedrock/"):
        # Bedrock does not enforce a response schema, so gpt-oss answers a ReAct turn in
        # prose ("We need to call read_draft.") where dspy expects its field markers, and
        # the adapter gives up. Observed through OpenRouter's Bedrock endpoint, and the
        # same endpoint is what a direct call reaches. `bedrock/converse/…` is the route
        # with native tool use, which is why the model id matters more here than usual.
        kwargs["additional_drop_params"] = ["response_format"]
    if model.startswith("deepseek/"):
        # DeepSeek rejects OUR json_schema response_format on both endpoints
        # ("This response_format type is unavailable now") — a small typed schema
        # passes, the nested section schema does not, so the feature gate is
        # schema-shaped. Dropping the param is the fix, and it is the whole fix: the
        # ChatAdapter's field-marker parsing carries structured output either way.
        kwargs["additional_drop_params"] = ["response_format"]
        # DeepSeek speaks BOTH OpenAI endpoints. Responses additionally returns
        # reasoning_content, which is why it was the default — but the framework arms
        # call chat completions and nothing else, so that default silently excluded
        # LangGraph, ADK and DeepAgents from every deepseek run. Chat by default so a
        # frozen run can still be compared across harnesses; ask for responses when the
        # reasoning trace is what you are after.
        if _WANT_REASONING_TRACE:
            kwargs["model_type"] = "responses"
    kwargs.update(_SAMPLING_OVERRIDE)
    return dspy.LM(model=model, **kwargs)


# Harness arms override the model per process (e.g. --model deepseek/…); the
# API/worker never set this, so production behaviour is unchanged.
_MODEL_OVERRIDE: str | None = None
# DeepSeek's Responses endpoint returns reasoning_content, which chat completions does
# not. Off by default because the framework arms speak chat only.
_WANT_REASONING_TRACE = False
# dspy caches LM responses to disk by default. In production that is free speed; in
# an experiment it is fatal — a repeated run replays the first sample instead of
# drawing a new one, so a stochastic arm reports as perfectly reproducible. `packed`
# appeared deterministic across eight cells for exactly this reason.
_SAMPLING_OVERRIDE: dict[str, Any] = {}


# Which OpenRouter providers may serve a request. Build a pin with
# ``openrouter_routing.pin_to``, which explains why a positive pin does not work and
# translates one into the exclusion list OpenRouter honours.
#
# Empty by default. This carried ``require_parameters: True`` while Cerebras served the
# account, because Cerebras rejected schemas containing ``minLength`` with
# ``wrong_api_format``. With Cerebras disabled it protects against nothing and excludes
# everything: it filters on DECLARED support, and Amazon Bedrock — now the endpoint that
# serves us — does not declare ``response_format`` even though it answers one. Leaving it
# on returned "No endpoints found that can handle the requested parameters" for every
# request. Re-enable it per run with ``--require-parameters`` if a provider that mangles
# schemas comes back into rotation.
_PROVIDER_ROUTING: dict[str, Any] = {}


def set_provider_routing(
    *,
    only: list[str] | None = None,
    ignore: list[str] | None = None,
    require_parameters: bool | None = None,
    allow_fallbacks: bool | None = None,
) -> None:
    """Restrict which OpenRouter providers may serve subsequently built LMs.

    ``require_parameters`` guards against a provider silently mangling our schema, but
    it filters on DECLARED support, so it also excludes providers that under-declare and
    work fine. ``allow_fallbacks=False`` makes a restriction binding instead of advisory.
    """
    global _PROVIDER_ROUTING  # noqa: PLW0603 — deliberate process-wide switch for harness arms
    _PROVIDER_ROUTING = {
        key: value
        for key, value in (
            ("only", only),
            ("ignore", ignore),
            ("require_parameters", require_parameters),
            ("allow_fallbacks", allow_fallbacks),
        )
        if value is not None and value != []
    }


def provider_routing() -> dict[str, Any]:
    """What routing this process is pinned to — recorded in the run fingerprint."""
    return dict(_PROVIDER_ROUTING)


def set_reasoning_trace(wanted: bool) -> None:
    """Ask DeepSeek for its Responses endpoint, which carries ``reasoning_content``.

    Costs the framework arms: they call chat completions and refuse anything else, so a
    run with this on compares dspy against nothing.
    """
    global _WANT_REASONING_TRACE  # noqa: PLW0603 — deliberate process-wide switch
    _WANT_REASONING_TRACE = wanted


def set_model_override(model: str | None) -> None:
    """Route every subsequently built LM to *model* (None restores the config)."""
    global _MODEL_OVERRIDE  # noqa: PLW0603 — deliberate process-wide switch for harness arms
    _MODEL_OVERRIDE = model


def set_sampling_override(*, cache: bool | None = None, temperature: float | None = None) -> None:
    """Pin cache and temperature for every subsequently built LM.

    Experiments call this so that what was sampled is recorded rather than
    inherited from a provider default, and so repeats draw fresh samples.
    """
    global _SAMPLING_OVERRIDE  # noqa: PLW0603 — deliberate process-wide switch for harness arms
    _SAMPLING_OVERRIDE = {
        key: value
        for key, value in (("cache", cache), ("temperature", temperature))
        if value is not None
    }


def sampling_settings() -> dict[str, Any]:
    """What sampling this process is pinned to — recorded in the run fingerprint."""
    return dict(_SAMPLING_OVERRIDE)
