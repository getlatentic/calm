"""Bake-off runner: execute strategy cells over the frozen eval set and report.

Implements the measurement protocol from
`docs/lesson-plan-strategy-experiment-preregistration.md`:

  * loads the frozen eval_set.json (stratified subtopics → LessonPeriod ids);
  * builds the SAME generation payloads production uses
    (build_session_context → SessionContextPayloadBuilder);
  * runs each strategy cell k times per subtopic with the DSPy cache OFF (so
    repeats reflect real stochastic variance, not cached identical draws);
  * scores every result by the deterministic OPT/HELD-OUT split (the LLM-judge
    primary outcome is added in a later step);
  * captures cost (attempts, llm_calls, latency) and writes report.json +
    report.md.

This RUNS the LLM. Keep `--limit 1` for the first smoke pass. Use a cheap model
during iteration via `DSPY_MODEL` (e.g. a small OpenRouter model), then switch to
the production model for the measured runs.

Usage:
    cd apps/backend
    # smoke: one subtopic, baseline only, cheap model
    DSPY_MODEL=openrouter/openai/gpt-4o-mini \
      uv run python -m experiments.strategy_bakeoff.runner --limit 1 --k 1 \
        --strategies baseline
    # fuller: all strata, baseline + best_of_3, k=3
    uv run python -m experiments.strategy_bakeoff.runner --k 3 \
      --strategies baseline,best_of_3
"""

from __future__ import annotations

import argparse
import asyncio
import json
from datetime import datetime, timezone
from pathlib import Path
from statistics import mean, pstdev

import dspy

import app.db.metadata  # noqa: F401  (register ORM models for standalone use)
from app.db.session import AsyncSessionLocal
from app.domains.artefacts.types.lesson_plan.application.service import (
    SessionContextPayloadBuilder,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import (
    build_session_context,
)

from .generation import ScoredLessonGenerationService
from .strategies import StrategyResult, run_baseline, run_best_of_n

EVAL_SET_PATH = Path(__file__).resolve().parent / "eval_set.json"
DEFAULT_OUTPUT_ROOT = Path(__file__).resolve().parents[2] / ".diagnostics" / "strategy-bakeoff"


def _configure_lm(*, cache: bool) -> str:
    """Configure DSPy LM + cache. Returns the model id used."""
    import os

    model = os.getenv("DSPY_MODEL", "openrouter/openai/gpt-oss-120b")
    if getattr(dspy.settings, "lm", None) is None:
        dspy.configure(lm=dspy.LM(model=model))
    # Cache OFF during measurement so k repeats are genuinely independent draws.
    dspy.configure_cache(enable_disk_cache=cache, enable_memory_cache=cache)
    return model


def _load_eval_set(limit: int | None) -> list[dict]:
    data = json.loads(EVAL_SET_PATH.read_text(encoding="utf-8"))
    rows: list[dict] = []
    for stratum, members in data["selected"].items():
        for row in members:
            rows.append({**row, "stratum": stratum})
    rows.sort(key=lambda r: (r["stratum"], r["subtopic_id"]))
    if limit is not None:
        # Take up to `limit` from EACH stratum so smoke runs stay representative.
        capped: list[dict] = []
        seen: dict[str, int] = {}
        for row in rows:
            count = seen.get(row["stratum"], 0)
            if count < limit:
                capped.append(row)
                seen[row["stratum"]] = count + 1
        return capped
    return rows


async def _payloads_for(period_id: str) -> tuple | None:
    async with AsyncSessionLocal() as db:
        session_context = await build_session_context(db, period_id)
        if session_context is None:
            return None
        built = SessionContextPayloadBuilder().build(session_context)
    return (built.session_scope, built.curriculum_scope, built.reference_context)


async def _run_strategy(
    *,
    name: str,
    service: ScoredLessonGenerationService,
    payloads: tuple,
) -> StrategyResult:
    if name == "baseline":
        return await run_baseline(service=service, payloads=payloads)
    if name.startswith("best_of_"):
        n = int(name.rsplit("_", 1)[1])
        return await run_best_of_n(service=service, payloads=payloads, n=n)
    raise ValueError(f"unknown strategy: {name}")


def _aggregate(results: list[StrategyResult]) -> dict:
    """Aggregate k repeats of one (strategy, subtopic) cell."""
    opt_pass = [1.0 if r.opt_passed else 0.0 for r in results]
    held_pass = [1.0 if r.held_out_passed else 0.0 for r in results]
    full_pass = [1.0 if r.fully_passed else 0.0 for r in results]
    rewards = [r.opt_reward for r in results]
    latencies = [r.total_latency_ms for r in results]
    llm_calls = [r.total_llm_calls for r in results if r.total_llm_calls is not None]
    return {
        "repeats": len(results),
        "opt_pass_rate": round(mean(opt_pass), 3) if opt_pass else 0.0,
        "held_out_pass_rate": round(mean(held_pass), 3) if held_pass else 0.0,
        "full_pass_rate": round(mean(full_pass), 3) if full_pass else 0.0,
        "mean_opt_reward": round(mean(rewards), 3) if rewards else 0.0,
        "stdev_opt_reward": round(pstdev(rewards), 3) if len(rewards) > 1 else 0.0,
        "mean_latency_ms": round(mean(latencies), 1) if latencies else 0.0,
        "mean_llm_calls": round(mean(llm_calls), 1) if llm_calls else None,
        "violation_codes": sorted(
            {v.split(":", 1)[0].strip() for r in results for v in r.violations}
        ),
    }


def _render_markdown(report: dict) -> str:
    lines = [
        "# Strategy Bake-off Report",
        "",
        f"- Generated: `{report['generated_at']}`",
        f"- Model: `{report['model']}`",
        f"- Cache: `{'on' if report['cache'] else 'off'}`",
        f"- k (repeats): `{report['k']}`",
        f"- Strategies: `{', '.join(report['strategies'])}`",
        "",
        "| Stratum | Subtopic | Strategy | OPT pass | HELD-OUT pass | Full pass | "
        "mean reward | mean ms | mean calls | violation codes |",
        "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
    ]
    for cell in report["cells"]:
        agg = cell["aggregate"]
        lines.append(
            f"| {cell['stratum']} | {cell['subtopic_id'].replace('jss1-math-', '')} "
            f"| {cell['strategy']} | {agg['opt_pass_rate']} | {agg['held_out_pass_rate']} "
            f"| {agg['full_pass_rate']} | {agg['mean_opt_reward']} | {agg['mean_latency_ms']} "
            f"| {agg['mean_llm_calls']} | {', '.join(agg['violation_codes']) or '-'} |"
        )
    return "\n".join(lines) + "\n"


async def main_async(args: argparse.Namespace) -> int:
    model = _configure_lm(cache=args.cache)
    eval_rows = _load_eval_set(args.limit)
    strategies = [s.strip() for s in args.strategies.split(",") if s.strip()]
    service = ScoredLessonGenerationService(final_writer_mode=args.final_writer_mode)

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    output_dir = (Path(args.output_dir) if args.output_dir else DEFAULT_OUTPUT_ROOT) / timestamp
    output_dir.mkdir(parents=True, exist_ok=True)

    cells: list[dict] = []
    for row in eval_rows:
        payloads = await _payloads_for(row["lesson_period_id"])
        for strategy in strategies:
            results: list[StrategyResult] = []
            if payloads is None:
                results = []
            else:
                for _ in range(max(1, args.k)):
                    results.append(
                        await _run_strategy(name=strategy, service=service, payloads=payloads)
                    )
            cell = {
                "stratum": row["stratum"],
                "subtopic_id": row["subtopic_id"],
                "lesson_period_id": row["lesson_period_id"],
                "strategy": strategy,
                "payload_missing": payloads is None,
                "aggregate": _aggregate(results) if results else {"repeats": 0},
                "runs": [
                    {
                        "opt_reward": r.opt_reward,
                        "attempts": r.attempts,
                        "opt_passed": r.opt_passed,
                        "held_out_passed": r.held_out_passed,
                        "fully_passed": r.fully_passed,
                        "violations": r.violations,
                        "total_latency_ms": r.total_latency_ms,
                        "total_llm_calls": r.total_llm_calls,
                        "error": r.error,
                    }
                    for r in results
                ],
            }
            cells.append(cell)
            agg = cell["aggregate"]
            print(
                f"[{row['stratum']}] {row['subtopic_id'][:48]:48} {strategy:12} "
                f"opt={agg.get('opt_pass_rate', '-')} full={agg.get('full_pass_rate', '-')} "
                f"reward={agg.get('mean_opt_reward', '-')}"
            )

    report = {
        "generated_at": timestamp,
        "model": model,
        "cache": args.cache,
        "k": args.k,
        "strategies": strategies,
        "eval_rows": len(eval_rows),
        "cells": cells,
    }
    (output_dir / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    (output_dir / "report.md").write_text(_render_markdown(report), encoding="utf-8")
    print(f"\nWrote {output_dir}/report.md")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--k", type=int, default=1, help="Repeats per (strategy, subtopic).")
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Max subtopics per stratum (smoke runs). Omit for the full eval set.",
    )
    parser.add_argument(
        "--strategies",
        default="baseline",
        help="Comma-separated cells, e.g. baseline,best_of_3.",
    )
    parser.add_argument("--final-writer-mode", default="chain_of_thought")
    parser.add_argument(
        "--cache",
        action="store_true",
        help="Enable DSPy cache (OFF by default for honest variance).",
    )
    parser.add_argument("--output-dir", default=None)
    args = parser.parse_args()
    return asyncio.run(main_async(args))


if __name__ == "__main__":
    raise SystemExit(main())
