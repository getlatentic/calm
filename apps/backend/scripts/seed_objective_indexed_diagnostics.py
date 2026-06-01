"""Seed objective-indexed exit-ticket diagnostics for a plan's focal learners.

The early H2 pilot diagnostics were captured in the legacy `mastered_step_ids`
shape, which produces no `ObjectiveLearnerState` — so P1 personalisation falls
back to the base pack and every focal learner gets an identical pack. This script
(re)writes each focal learner's diagnostic in the objective-indexed shape that
`LearnerStateService` consumes (per-objective score/max_score + misconception /
confidence / perceived_difficulty), assigning each learner a DISTINCT band profile
so the H2 packets genuinely differ.

Idempotent: deletes any existing submission for (student, plan) then inserts the
objective-indexed one with a stable diagnostic_id.

    uv run python scripts/seed_objective_indexed_diagnostics.py \
        --plan-version <PLAN_VERSION_ID> \
        --learners JSS1-aisha-0382,JSS1-chidinma-c05f,JSS1-adebayo-d47e,JSS1-chukwuemeka-b6e5
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import delete, select

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

load_dotenv(BASE_DIR / ".env", override=False)

import app.db.metadata  # noqa: E402,F401
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (  # noqa: E402
    PlanVersion,
)
from app.domains.assessments.models import ExitTicketSubmission  # noqa: E402
from app.shared.time import utc_now  # noqa: E402

# Distinct band profiles cycled across focal learners so each P1 pack differs.
# Each entry is (score_fraction, confidence, perceived_difficulty, misconception_code).
_BAND_PROFILES = [
    (0.20, "low", "high", "common-multiple-vs-factor"),  # remediate + misconception
    (0.60, "medium", "medium", None),  # reinforce
    (0.90, "high", "low", None),  # extend
    (0.45, "low", "medium", "lcm-largest-not-smallest"),  # remediate + misconception
]


def _objective_results(objective_ids: list[str], profile_index: int) -> dict:
    fraction, confidence, difficulty, misconception = _BAND_PROFILES[
        profile_index % len(_BAND_PROFILES)
    ]
    max_score = 4
    objectives = []
    for offset, objective_id in enumerate(objective_ids):
        # vary the second objective slightly so the two objectives can differ in band
        adjusted = min(1.0, max(0.0, fraction + (0.15 if offset % 2 else 0.0)))
        row: dict = {
            "lesson_objective_id": objective_id,
            "score": round(adjusted * max_score),
            "max_score": max_score,
            "confidence": confidence,
            "perceived_difficulty": difficulty,
        }
        if misconception and offset == 0:
            row["misconception_code"] = misconception
            row["misconception_description"] = (
                "Confuses common multiples with common factors."
                if "factor" in misconception
                else "Picks the largest common multiple instead of the smallest as the LCM."
            )
        objectives.append(row)
    return {"objectives": objectives}


async def main(plan_version_id: str, learner_ids: list[str]) -> None:
    async with AsyncSessionLocal() as db:
        plan = (
            await db.execute(
                select(PlanVersion).where(PlanVersion.version_id == plan_version_id)
            )
        ).scalars().first()
        if plan is None:
            print(f"plan_version not found: {plan_version_id}")
            sys.exit(2)
        session_plan = plan.session_plan or {}
        objective_ids = [
            str(o.get("lesson_objective_id"))
            for o in session_plan.get("lesson_plan_objectives", [])
            if o.get("lesson_objective_id")
        ]
        if not objective_ids:
            print("plan has no lesson_plan_objectives")
            sys.exit(2)
        print(f"plan {plan_version_id}: objectives={objective_ids}")

        for index, learner_id in enumerate(learner_ids):
            results = _objective_results(objective_ids, index)
            diagnostic_id = f"DIA-oi-{learner_id}"
            await db.execute(
                delete(ExitTicketSubmission).where(
                    ExitTicketSubmission.student_id == learner_id,
                    ExitTicketSubmission.plan_version_id == plan_version_id,
                )
            )
            db.add(
                ExitTicketSubmission(
                    diagnostic_id=diagnostic_id,
                    student_id=learner_id,
                    plan_version_id=plan_version_id,
                    results_json=results,
                    created_at=utc_now(),
                )
            )
            bands = [
                f"{o['lesson_objective_id']}={o['score']}/{o['max_score']}"
                for o in results["objectives"]
            ]
            print(f"  {learner_id}: {diagnostic_id} {bands}")
        await db.commit()
        print("done")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--plan-version", required=True)
    parser.add_argument("--learners", required=True, help="comma-separated student ids")
    args = parser.parse_args()
    asyncio.run(
        main(args.plan_version, [s.strip() for s in args.learners.split(",") if s.strip()])
    )
