"""Trace one engine draft on one harness: what reached the generator and what came back.

Run from ``apps/backend``, before any batch on a harness::

    uv run python -m experiments.lesson_note_engine.trace --harness opencode --plan-version <id>

The engine arm writes one lesson's note through a proxy that keeps every exchange with the
generator's endpoint. The run folder holds each exchange as sent and received
(``exchanges.jsonl``), a summary to read (``summary.md``): the tools and part schema as sent,
the native tool calls as returned, the refusals the model was sent back; and what the note took.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
from pathlib import Path

from app.domains.content_engine.infrastructure.harness.choice import Harness
from app.infra.dspy_lm import build_dspy_lm, custom_endpoint
from experiments.lesson_note_engine.engine_arm import engine_notes
from experiments.lesson_note_engine.run import _plan
from experiments.lesson_note_engine.trace_summary import summary
from experiments.lesson_note_engine.wire import Exchange, recording
from experiments.run_folders import open_run

HERE = Path(__file__).parent


def _upstream() -> str:
    """The generator's host, before the proxy is put in front of it."""
    base = custom_endpoint("generator").get("api_base", "")
    if not base:
        raise SystemExit("the generator has no OpenAI-compatible endpoint to trace")
    return base.removesuffix("/v1")


def _write(folder: Path, exchanges: list[Exchange], measures: object) -> None:
    lines = [json.dumps(exchange.__dict__, ensure_ascii=False) for exchange in exchanges]
    (folder / "exchanges.jsonl").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (folder / "measures.json").write_text(json.dumps(measures, indent=1), encoding="utf-8")
    (folder / "summary.md").write_text(summary(exchanges), encoding="utf-8")


async def main(harness: Harness, plan_version_id: str) -> None:
    upstream = _upstream()
    plan = await _plan(plan_version_id)
    async with recording(upstream) as (proxy, base_url):
        os.environ["GENERATOR_API_BASE"] = base_url
        run = await engine_notes(plan, plan_version_id, build_dspy_lm(), harness=harness)
    label, folder = open_run(HERE / "runs", stem=f"trace-{harness.value}", resume=None)
    _write(folder, proxy.exchanges, run.measures)
    print(f"{label}: {len(proxy.exchanges)} exchanges; {run.measures}")
    print(f"read {folder / 'summary.md'}")


if __name__ == "__main__":
    from app.environment import prepare_environment

    prepare_environment()
    from app.dspy_setup import configure_dspy

    configure_dspy()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--harness", choices=[h.value for h in Harness], required=True)
    parser.add_argument("--plan-version", required=True, help="One lesson's plan version ID")
    arguments = parser.parse_args()
    asyncio.run(main(Harness(arguments.harness), arguments.plan_version))
