"""Batch-generate + persist lesson plans for a term's JSS1-maths subtopics.

Drives each subtopic that has a LessonPeriod through the REAL app-service persist
path (LessonPlanApplicationService.generate -> SessionPlanValidator -> persist), so
the output is a real, validated, queryable plan version — the same path the M1 fix
unblocked. Idempotent: skips subtopics that already have a persisted plan unless
--force. Routes by grounding_mode (curated for grounded, monolithic+refine for
no-linkage) exactly as production does.

    uv run python scripts/batch_generate_term_plans.py --term "Third Term"
    uv run python scripts/batch_generate_term_plans.py --term "Third Term" --limit 3 --dry-run
"""

from __future__ import annotations

import argparse
import asyncio
import sys
import time
from pathlib import Path

import dspy
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

load_dotenv(BASE_DIR / ".env", override=False)

from sqlalchemy import select  # noqa: E402

import app.db.metadata  # noqa: E402,F401
from app.config import CONFIG  # noqa: E402
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.domains.artefacts.types.lesson_plan.api.schemas import (  # noqa: E402
    PlanGenerateRequest,
)
from app.domains.artefacts.types.lesson_plan.application.service import (  # noqa: E402
    GenerationFailedError,
    LessonPlanApplicationService,
    PlanValidationError,
)
from app.domains.artefacts.types.lesson_plan.drafting.application.runtime import (  # noqa: E402
    LessonGenerationService,
)
from app.domains.artefacts.types.lesson_plan.drafting.validation.validator_service import (  # noqa: E402
    SessionPlanValidatorService,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (  # noqa: E402
    LessonPlan,
)
from app.domains.curriculum.models.curriculum import (  # noqa: E402
    CurriculumSubtopic,
    CurriculumTopic,
)
from app.domains.teaching.models.syllabus import LessonPeriod  # noqa: E402


async def _targets(db, term: str) -> list[tuple[str, str]]:
    """(lesson_period_id, subtopic_id) for term JSS1-maths subtopics with a period."""
    topic_keys = (
        await db.execute(
            select(CurriculumTopic.topic_key).filter(
                CurriculumTopic.term == term,
                CurriculumTopic.subject.ilike("%math%"),
            )
        )
    ).scalars().all()
    subs = (
        await db.execute(
            select(CurriculumSubtopic.subtopic_id).filter(
                CurriculumSubtopic.topic_key.in_(topic_keys)
            )
        )
    ).scalars().all()
    targets: list[tuple[str, str]] = []
    for subtopic_id in subs:
        period = (
            await db.execute(
                select(LessonPeriod.id)
                .filter(LessonPeriod.subtopic_id == subtopic_id)
                .order_by(LessonPeriod.period_number)
                .limit(1)
            )
        ).scalars().first()
        if period is not None:
            targets.append((str(period), subtopic_id))
    return targets


async def _has_plan(db, session_id: str) -> bool:
    existing = (
        await db.execute(
            select(LessonPlan.plan_id).filter(LessonPlan.session_id == session_id).limit(1)
        )
    ).scalars().first()
    return existing is not None


async def main(term: str, limit: int | None, dry_run: bool, force: bool) -> None:
    dspy.configure(lm=dspy.LM(model=CONFIG.dspy_model))
    async with AsyncSessionLocal() as db:
        targets = await _targets(db, term)
    if limit is not None:
        targets = targets[:limit]
    print(f"{term}: {len(targets)} subtopics with a LessonPeriod")

    ok, skipped, failed = 0, 0, []
    for index, (session_id, subtopic_id) in enumerate(targets, start=1):
        async with AsyncSessionLocal() as db:
            if not force and await _has_plan(db, session_id):
                print(f"[{index}/{len(targets)}] SKIP (has plan) {subtopic_id}")
                skipped += 1
                continue
            if dry_run:
                print(f"[{index}/{len(targets)}] would generate {subtopic_id}")
                continue
            svc = LessonPlanApplicationService(
                db=db,
                generator=LessonGenerationService(),
                validator=SessionPlanValidatorService(),
            )
            started = time.perf_counter()
            try:
                resp = await svc.generate(
                    PlanGenerateRequest(session_id=session_id, teacher_id="batch-term")
                )
            except PlanValidationError as exc:
                print(f"[{index}/{len(targets)}] VALIDATION_FAIL {subtopic_id}: {exc.detail}")
                failed.append((subtopic_id, f"validation: {exc.detail}"))
                continue
            except GenerationFailedError as exc:
                print(f"[{index}/{len(targets)}] GEN_FAIL {subtopic_id}: {exc.__cause__!r}")
                failed.append((subtopic_id, f"generation: {exc.__cause__!r}"))
                continue
            elapsed = time.perf_counter() - started
            objectives = len(resp.session_plan.lesson_plan_objectives)
            print(
                f"[{index}/{len(targets)}] OK {subtopic_id} -> {resp.version_id} "
                f"({objectives} objectives, {elapsed:.0f}s)"
            )
            ok += 1

    print(f"\nDONE term={term}: ok={ok} skipped={skipped} failed={len(failed)}")
    for subtopic_id, reason in failed:
        print(f"  FAILED {subtopic_id}: {reason}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--term", default="Third Term")
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    asyncio.run(main(args.term, args.limit, args.dry_run, args.force))
