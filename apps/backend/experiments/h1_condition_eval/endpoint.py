"""What the configured LLM endpoint actually offers.

A Bedrock model id is not guessable — ``openai.gpt-oss-120b-1:0``,
``us.anthropic.claude-sonnet-5-...`` — and naming one wrong fails a whole run at the
first call. This asks the endpoint, which costs nothing: it is a metadata request and
consumes no tokens.

    uv run python -m experiments.h1_condition_eval.endpoint
    uv run python -m experiments.h1_condition_eval.endpoint --like claude
"""

from __future__ import annotations

import argparse
import json
import urllib.error
import urllib.request

from app.infra.dspy_lm import custom_endpoint


def offered() -> list[str]:
    """Every model id the configured endpoint serves."""
    endpoint = custom_endpoint()
    if not endpoint:
        raise SystemExit(
            "No endpoint configured. Set LLM_API_BASE and LLM_API_KEY — see "
            "app/infra/dspy_lm.custom_endpoint."
        )
    url = endpoint["api_base"].rstrip("/") + "/models"
    request = urllib.request.Request(
        url, headers={"Authorization": f"Bearer {endpoint['api_key']}"}
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            payload = json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"HTTP {error.code} from {url}: {error.read()[:300]!r}") from error
    return sorted(str(model.get("id", "?")) for model in payload.get("data", []))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--like", default="", help="only ids containing this")
    args = parser.parse_args()
    ids = [model for model in offered() if args.like.lower() in model.lower()]
    print(f"{len(ids)} model(s):")
    for model in ids:
        print(f"  {model}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
