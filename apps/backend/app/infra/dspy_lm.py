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

import dspy

from app.config import CONFIG


def build_dspy_lm() -> dspy.LM:
    """The process-wide DSPy LM (model + OpenRouter provider routing)."""
    kwargs: dict[str, object] = {}
    if CONFIG.dspy_model.startswith("openrouter/"):
        kwargs["extra_body"] = {"provider": {"require_parameters": True}}
    return dspy.LM(model=CONFIG.dspy_model, **kwargs)
