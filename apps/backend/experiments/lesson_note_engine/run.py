"""Run both arms over the frozen set and write the blinded review. See the package docstring."""

from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.infra.dspy_lm import build_dspy_lm
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView
from experiments.lesson_note_engine.current_arm import current_notes
from experiments.lesson_note_engine.engine_arm import engine_notes
from experiments.lesson_note_engine.review import blinded
from experiments.run_folders import add_run_arguments, open_run

HERE = Path(__file__).parent
SEED = 20260926


async def _plan(plan_version_id: str) -> SessionPlanView:
    async with AsyncSessionLocal() as db:
        stored = await db.scalar(
            select(PlanVersion.session_plan).where(PlanVersion.version_id == plan_version_id)
        )
    if stored is None:
        raise SystemExit(f"there is no plan version {plan_version_id}")
    return SessionPlanView.model_validate(stored)


async def _lesson(plan_version_id: str, folder: Path) -> JsonObject:
    """Both arms' notes for one lesson, kept in the run folder so a resumed run skips it."""
    done = folder / f"{plan_version_id}.json"
    if done.exists():
        return json.loads(done.read_text(encoding="utf-8"))
    plan = await _plan(plan_version_id)
    lm = build_dspy_lm()
    lesson: JsonObject = {
        "plan_version_id": plan_version_id,
        "title": plan.title or plan.topic or plan_version_id,
        "steps": [{"step_id": step.step_id, "title": step.title or ""} for step in plan.steps],
        "notes": {
            "engine": await engine_notes(plan, plan_version_id, lm),
            "current": await current_notes(plan, plan_version_id, lm),
        },
    }
    done.write_text(json.dumps(lesson, indent=1, ensure_ascii=False), encoding="utf-8")
    return lesson


async def main(label: str, resume: str | None) -> None:
    plan_version_ids = json.loads((HERE / "frozen_set.json").read_text())["plan_version_ids"]
    run_label, folder = open_run(HERE / "runs", stem=label, resume=resume)
    lessons = []
    for plan_version_id in plan_version_ids:
        lessons.append(await _lesson(plan_version_id, folder))
        print(f"{plan_version_id}: both arms written", flush=True)
    items, key = blinded(lessons, SEED)
    (folder / "review.json").write_text(json.dumps(items, indent=1, ensure_ascii=False))
    (folder / "key.json").write_text(json.dumps(key, indent=1))
    print(f"{run_label}: {len(items)} steps to review in {folder / 'review.json'}")


if __name__ == "__main__":
    from app.environment import prepare_environment

    prepare_environment()
    from app.dspy_setup import configure_dspy

    configure_dspy()
    parser = argparse.ArgumentParser(description=__doc__)
    add_run_arguments(parser, stem_help="What this run compares, e.g. pre.")
    arguments = parser.parse_args()
    asyncio.run(main(arguments.label or "compare", arguments.resume))
