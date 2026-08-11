"""Pin an OpenRouter request to one provider, using the directive it honours.

Neither ``only`` nor ``order`` pins. Naming a provider OpenRouter judges ineligible for
the request — Amazon Bedrock does not declare ``response_format``, though it answers a
strict-schema request correctly — makes it fall back to another provider, or, with
``allow_fallbacks: false``, report "No endpoints found". Measured 2026-08-04 for
gpt-oss-120b: every ``only``/``order`` pin was served by Cerebras instead.

``ignore`` IS enforced. So pinning to a provider means naming every other one, which is
what this builds. ``require_parameters`` has to come off too, since it is what makes an
under-declaring provider ineligible in the first place.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any

ENDPOINTS_URL = "https://openrouter.ai/api/v1/models/{model}/endpoints"
_TIMEOUT_SECONDS = 30


def _model_id(model: str) -> str:
    """``openrouter/openai/gpt-oss-120b`` -> ``openai/gpt-oss-120b``."""
    return model.removeprefix("openrouter/")


def serving_providers(model: str) -> set[str]:
    """Every provider slug currently serving *model*, from OpenRouter's own listing."""
    url = ENDPOINTS_URL.format(model=_model_id(model))
    try:
        # The scheme is fixed by ENDPOINTS_URL; only the model id is interpolated,
        # so neither file:/ nor a custom scheme is reachable here.
        with urllib.request.urlopen(  # noqa: S310  # nosec B310
            url, timeout=_TIMEOUT_SECONDS
        ) as response:
            endpoints = json.load(response)["data"]["endpoints"]
    except (urllib.error.URLError, KeyError, ValueError) as error:
        raise SystemExit(f"cannot list providers for {model}: {error}") from error
    return {endpoint["tag"].split("/")[0] for endpoint in endpoints}


def pin_to(model: str, providers: list[str]) -> dict[str, Any]:
    """Routing that leaves *providers* as the only ones able to serve *model*."""
    if not model.startswith("openrouter/"):
        raise SystemExit(f"provider pinning is OpenRouter-only; {model} already names its provider")
    serving = serving_providers(model)
    unknown = sorted(set(providers) - serving)
    if unknown:
        raise SystemExit(
            f"{', '.join(unknown)} does not serve {_model_id(model)}. "
            f"Available: {', '.join(sorted(serving))}"
        )
    return {
        "ignore": sorted(serving - set(providers)),
        "require_parameters": False,
        # Without this the exclusion is only a preference: `allow_fallbacks` defaults to
        # true, so a request the pinned provider fails is quietly served by an excluded
        # one. A pinned run showed one Cerebras call among the Bedrock ones for exactly
        # this reason, which silently makes a run two providers wide. Fail instead.
        "allow_fallbacks": False,
    }
