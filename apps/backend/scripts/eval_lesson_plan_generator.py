"""Minimal evaluation for lesson plan generator."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(override=True)

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

from app.db.session import SessionLocal  # noqa: E402
from app.domains.lesson_generator.deps import get_lesson_plan_generator  # noqa: E402
from app.domains.lesson_generator.validators import validate_session_plan  # noqa: E402
from app.domains.plans.service import build_session_context  # noqa: E402


def main() -> None:
    session_id = os.getenv("EVAL_SESSION_ID")

    with SessionLocal() as db:
        if session_id is None:
            first_session = (
                db.execute("SELECT session_id FROM class_sessions ORDER BY session_id LIMIT 1")
                .scalars()
                .first()
            )
            if first_session is None:
                raise RuntimeError("No sessions found; seed the database first.")
            session_id = first_session

        context = build_session_context(db, session_id)
        if context is None:
            raise RuntimeError(f"Session not found: {session_id}")

        generator = get_lesson_plan_generator()
        generation = generator.generate(
            session_context={
                "session_id": context.session_id,
                "subject": context.subject,
                "track": context.track,
                "grade": context.grade,
                "term": context.term,
                "week": context.week,
                "day_index": context.day_index,
                "topic": context.topic,
                "subtopic": context.subtopic,
                "duration_minutes": context.duration_minutes,
                "session_objectives": context.session_objectives,
            },
            curriculum_context={
                "topic": context.topic,
                "general_objectives": context.general_objectives,
                "session_objectives": context.session_objectives,
            },
            reference_context=context.reference_materials,
            constraints={"time_budget_minutes": context.duration_minutes},
        )

    errors = validate_session_plan(generation.session_plan)

    report = {
        "session_id": session_id,
        "valid_schema": len(errors) == 0,
        "error_count": len(errors),
        "errors": errors[:5],
        "session_plan_steps": len((generation.session_plan or {}).get("steps", [])),
    }

    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
