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
from app.infra.llm_models import recorded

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

#: Where the bedrock-runtime judge is called, when nothing in the environment says.
DEFAULT_AWS_REGION = "us-east-1"


#: The wire formats litellm can be told to speak, which is all a provider is here.
#: ``openai`` and ``anthropic`` are the two Bedrock mantle serves, and DeepSeek serves the
#: first. ``bedrock`` is the runtime endpoint, which is not a URL at all — litellm signs
#: with SigV4 through boto3, so it takes a region and a profile instead of a base and a
#: key. ``openrouter`` remains only because past runs recorded it and their fingerprints
#: must still parse.
PROVIDERS = ("openai", "anthropic", "openrouter", "bedrock")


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
    if model.partition("/")[0] in PROVIDERS:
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
#: The wire format is set per role as ``{ROLE}_PROVIDER`` and composed onto the model
#: name; see ``configured_model``. ``llm_models.MODELS`` records the prefix each model
#: should take.
_ENDPOINT_ENV = {
    "generator": ("GENERATOR_API_BASE", "LLM_API_BASE", "BEDROCK_ENDPOINT"),
    "judge": ("JUDGE_API_BASE",),
}
_KEY_ENV = {
    "generator": ("GENERATOR_API_KEY", "LLM_API_KEY", "AWS_BEARER_TOKEN_BEDROCK"),
    "judge": ("JUDGE_API_KEY",),
}


#: Where each wire format lives, relative to a host root. Probed, not assumed: on Bedrock
#: mantle a routed path rejects a bad body with 400 and an unrouted one 404s with an empty
#: body, and ``/v1/messages`` — the obvious guess, and what litellm builds from a ``/v1``
#: base — 404s. Anthropic sits under ``/anthropic``. DeepSeek is the same shape, which is
#: why one rule covers both hosts.
_WIRE_ROOT = {"openai": "/v1", "anthropic": "/anthropic", "openrouter": "/api/v1"}

#: Everything a host root may already have appended, longest first so a full path is
#: stripped before its prefix is.
_WIRE_PATHS = (
    "/v1/chat/completions",
    "/anthropic/v1/messages",
    "/v1/messages",
    "/chat/completions",
    "/messages",
    "/v1/responses",
    "/responses",
    "/api/v1",
    "/anthropic",
    "/v1",
)


def _host_root(base: str) -> str:
    """*base* with any API path taken off, leaving the host to hang a format on."""
    base = base.rstrip("/")
    for path in _WIRE_PATHS:
        if base.endswith(path):
            return base[: -len(path)].rstrip("/")
    return base


def wire_format(role: str, model: str = "") -> str:
    """The protocol a call speaks — the prefix of the model being called.

    *model* wins over the environment because the model is what is actually on the wire.
    ``--judge-model openai/zai.glm-5`` against ``JUDGE_PROVIDER=anthropic`` sent an
    OpenAI-shaped request to the Anthropic base and 404'd; the flag is documented, so
    that was reachable from the CLI as written.
    """
    return (model or configured_model(role) or CONFIG.dspy_model).partition("/")[0]


def custom_endpoint(role: str = "generator", model: str = "") -> dict[str, str]:
    """The endpoint a *role* calls through, or empty when none is configured.

    One host serves both protocols but NOT at one base, which cost a run to learn: a
    Claude judge on ``.../v1`` had litellm build ``/v1/v1/messages`` and 404. So the
    configured URL is reduced to its host and the role's own format is appended —
    ``/v1`` for OpenAI, ``/anthropic`` for Anthropic — and any of the shapes a console
    hands out can be pasted in.

    Secrets stay in env; ``AppConfig`` reads code defaults only, deliberately.

        GENERATOR_API_BASE=https://bedrock-mantle.us-east-1.api.aws/v1
        GENERATOR_API_KEY=<bedrock api key>
        # JUDGE_API_BASE / JUDGE_API_KEY only when the judge is somewhere else
    """
    if wire_format(role, model) == "bedrock":
        # Not a URL. litellm signs with SigV4 via boto3's own credential chain, so the
        # region is the whole configuration and AWS_PROFILE (or the usual AWS_* vars)
        # carries the credentials. Returning a base or a key here would be ignored.
        return {"aws_region_name": os.environ.get("AWS_REGION") or DEFAULT_AWS_REGION}
    base = next((os.environ[name] for name in _ENDPOINT_ENV[role] if os.environ.get(name)), "")
    key = next((os.environ[name] for name in _KEY_ENV[role] if os.environ.get(name)), "")
    if not base and role == "judge":
        inherited = custom_endpoint("generator", model)
        base, key = inherited.get("api_base", ""), key or inherited.get("api_key", "")
        base = _host_root(base)
    if not base:
        return {}
    if not key:
        raise RuntimeError(
            f"{role}: an endpoint is configured but no key. Set {_KEY_ENV[role][0]}. The "
            "AWS access key/secret pair is NOT used on this route — that is the native "
            "bedrock/ SigV4 path, which we do not take."
        )
    root = _host_root(base)
    return {"api_base": root + _WIRE_ROOT.get(wire_format(role, model), "/v1"), "api_key": key}


def build_dspy_lm() -> dspy.LM:
    """The process-wide DSPy LM (model + provider routing + per-call timeout)."""
    model = active_model_name()
    kwargs: dict[str, Any] = {
        "timeout": LLM_REQUEST_TIMEOUT_SECONDS,
        "num_retries": LLM_RATE_LIMIT_RETRIES,
        **custom_endpoint("generator", model),
    }
    if model.startswith("openrouter/") and _PROVIDER_ROUTING:
        kwargs["extra_body"] = {"provider": dict(_PROVIDER_ROUTING)}
    if (known := recorded(model)) and known.drops_response_format:
        # Declared per model in llm_models, not inferred from the name. These checks used
        # to read `model.startswith("deepseek/")`, and pointing DeepSeek at its own
        # OpenAI-compatible endpoint as `openai/deepseek-v4-flash` silently stopped them
        # firing — the param came back and the first call would have failed.
        kwargs["additional_drop_params"] = ["response_format"]
    if model.startswith("openai/deepseek") and _WANT_REASONING_TRACE:
        # DeepSeek speaks both OpenAI endpoints; Responses adds reasoning_content. Off by
        # default because the framework arms call chat completions and refuse anything
        # else, so switching excludes LangGraph, ADK and DeepAgents from the run.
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
