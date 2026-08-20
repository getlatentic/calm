"""What an LLM endpoint actually offers.

A Bedrock model id is not guessable — ``openai.gpt-oss-120b-1:0``,
``us.anthropic.claude-sonnet-5-...`` — and naming one wrong fails a whole run at the
first call. This asks the endpoint, which costs nothing: it is a metadata request and
consumes no tokens.

**Bedrock core and mantle do not serve the same catalogue.** A model on one need not be
on the other, so the judge and the generator may have to sit on different endpoints —
which is what ``JUDGE_API_BASE`` is for. Point ``--base`` at each in turn to see what
each has before choosing.

    uv run python -m experiments.h1_condition_eval.endpoint --like claude
    uv run python -m experiments.h1_condition_eval.endpoint \
        --base https://bedrock-core... --like claude
"""

from __future__ import annotations

import argparse
import json
import urllib.error
import urllib.request
from pathlib import Path

from app.infra.dspy_lm import custom_endpoint

HERE = Path(__file__).parent


def offered(base: str = "") -> list[str]:
    """Every model id an endpoint serves. Defaults to the configured one."""
    endpoint = custom_endpoint()
    if base:
        endpoint = {**endpoint, "api_base": base.removesuffix("/chat/completions").rstrip("/")}
    if not endpoint.get("api_base") or not endpoint.get("api_key"):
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


def price(model: str) -> tuple[float, float] | None:
    """(input, output) dollars per million tokens, from litellm's own table.

    litellm ships pricing for ~3000 ids and keeps it current, so this is read rather
    than typed. A hand-kept table is a second thing to get wrong, and the cost is what
    a spending decision turns on.
    """
    import litellm

    for candidate in (model, model.rsplit("/", 1)[-1]):
        info = litellm.model_cost.get(candidate)
        if info and info.get("input_cost_per_token"):
            return (
                float(info["input_cost_per_token"]) * 1e6,
                float(info.get("output_cost_per_token") or 0) * 1e6,
            )
    return None


def judging_cost(run_label: str, model: str) -> str:
    """What one blinded pass over a run's packets would cost, before running it."""
    packets = HERE / "runs" / run_label / "rating" / "packets"
    if not packets.is_dir():
        return f"no packets for {run_label!r} — build them with rater_packets first"
    sizes = [len(path.read_text(encoding="utf-8")) for path in packets.glob("*.md")]
    if not sizes:
        return f"no packets for {run_label!r}"
    # ~4 characters to a token, and a judgment is four dimensions of score, evidence
    # and rationale — about 900 output tokens, measured on the passes already run.
    tokens_in = sum(sizes) / 4 / 1e6
    tokens_out = len(sizes) * 900 / 1e6
    rate = price(model)
    if rate is None:
        return (
            f"{len(sizes)} packets, ~{tokens_in:.3f}M in / {tokens_out:.3f}M out — "
            f"litellm has no price for {model!r}, so this cannot be costed"
        )
    return (
        f"{len(sizes)} packets, ~{tokens_in:.3f}M in / {tokens_out:.3f}M out\n"
        f"  {model} at ${rate[0]:.2f}/${rate[1]:.2f} per M "
        f"-> ${tokens_in * rate[0] + tokens_out * rate[1]:.2f} for one pass"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--like", default="", help="only ids containing this")
    parser.add_argument(
        "--base", default="", help="ask this endpoint instead of the configured one"
    )
    parser.add_argument("--cost", default="", metavar="RUN", help="cost a judge pass over RUN")
    parser.add_argument("--model", default="", help="which model to cost")
    args = parser.parse_args()
    if args.cost:
        if not args.model:
            raise SystemExit("--cost needs --model")
        print(judging_cost(args.cost, args.model))
        return 0
    ids = [model for model in offered(args.base) if args.like.lower() in model.lower()]
    print(f"{len(ids)} model(s) on {args.base or 'the configured endpoint'}:")
    for model in ids:
        print(f"  {model}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
