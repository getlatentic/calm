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


def build_dspy_lm() -> dspy.LM:
    """The process-wide DSPy LM (model + OpenRouter provider routing + per-call timeout)."""
    kwargs: dict[str, Any] = {"timeout": LLM_REQUEST_TIMEOUT_SECONDS}
    if CONFIG.dspy_model.startswith("openrouter/"):
        kwargs["extra_body"] = {"provider": {"require_parameters": True}}
    return dspy.LM(model=CONFIG.dspy_model, **kwargs)
