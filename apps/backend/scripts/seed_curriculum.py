"""Seed curriculum and plan data from sample JSON files."""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(override=True)

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))
from sqlalchemy.dialects.postgresql import insert as pg_insert  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402
from app.domains.curriculum.models.curriculum import (  # noqa: E402
    ClassSession,
    CurriculumSubtopic,
    CurriculumTopic,
    ReferenceMaterial,
)
from app.domains.plans.models.plans import LessonPlan, PlanVersion  # noqa: E402


def slugify(value: str) -> str:
    value = value.lower()
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value


def topic_key_for(entry: dict, subject: str, track: str, grade: str, term: str) -> str:
    subject_key = slugify(subject)
    track_key = slugify(track)
    term_key = slugify(term)
    return f"{grade}-{track_key}-{subject_key}-{term_key}-w{entry['week']:02}"


def load_dataset(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def seed_dataset(dataset: dict) -> None:
    metadata = dataset["metadata"]
    subject = metadata["subject"]
    track = metadata.get("track", "General")
    grade = metadata["grade"]
    term = metadata["term"]

    with SessionLocal() as session:
        for entry in dataset["curriculum"]:
            topic_key = topic_key_for(entry, subject, track, grade, term)
            topic_values = {
                "topic_key": topic_key,
                "subject": subject,
                "track": track,
                "grade": grade,
                "term": term,
                "week": entry["week"],
                "topic": entry["topic"],
                "general_objectives": entry.get("general_objectives")
                or entry.get("objectives")
                or [],
            }
            session.execute(
                pg_insert(CurriculumTopic)
                .values(**topic_values)
                .on_conflict_do_nothing(index_elements=["topic_key"])
            )

            for subtopic in entry.get("subtopics", []):
                subtopic_values = {
                    "subtopic_id": subtopic["subtopic_id"],
                    "topic_key": topic_key,
                    "title": subtopic["title"],
                    "objectives": subtopic.get("objectives", []),
                }
                session.execute(
                    pg_insert(CurriculumSubtopic)
                    .values(**subtopic_values)
                    .on_conflict_do_nothing(index_elements=["subtopic_id"])
                )

        for session_row in dataset.get("sessions", []):
            topic_key = topic_key_for(session_row, subject, track, grade, term)
            session_values = {
                "session_id": session_row["session_id"],
                "topic_key": topic_key,
                "subtopic_id": session_row["subtopic_id"],
                "subject": session_row["subject"],
                "track": session_row["track"],
                "grade": session_row["grade"],
                "term": session_row["term"],
                "week": session_row["week"],
                "day_index": session_row["day_index"],
                "sequence_in_topic": session_row["sequence_in_topic"],
                "duration_minutes": session_row["duration_minutes"],
                "session_objectives": session_row.get("session_objectives", []),
            }
            session.execute(
                pg_insert(ClassSession)
                .values(**session_values)
                .on_conflict_do_nothing(index_elements=["session_id"])
            )

        for plan in dataset.get("lesson_plans", []):
            plan_values = {
                "plan_id": plan["plan_id"],
                "session_id": plan["session_id"],
                "title": plan["title"],
                "subject": plan["subject"],
                "track": plan["track"],
                "grade": plan["grade"],
                "created_by": plan.get("created_by"),
            }
            session.execute(
                pg_insert(LessonPlan)
                .values(**plan_values)
                .on_conflict_do_nothing(index_elements=["plan_id"])
            )

            for version in plan.get("plan_versions", []):
                created_at = version.get("created_at")
                if isinstance(created_at, str):
                    created_at = datetime.fromisoformat(created_at)

                version_values = {
                    "version_id": version["version_id"],
                    "plan_id": plan["plan_id"],
                    "source_type": plan.get("source_type", "generated"),
                    "parent_version_id": version.get("parent_version_id"),
                    "lesson_plan_text_ref": version["lesson_plan_text_ref"],
                    "plan_ir_ref": version["plan_ir_ref"],
                    "created_at": created_at or datetime.utcnow(),
                }
                session.execute(
                    pg_insert(PlanVersion)
                    .values(**version_values)
                    .on_conflict_do_nothing(index_elements=["version_id"])
                )

        for ref in dataset.get("reference_materials", []):
            ref_values = {
                "source_id": ref["source_id"],
                "type": ref["type"],
                "title": ref["title"],
                "subject": ref["subject"],
                "track": ref["track"],
                "grade": ref["grade"],
                "license": ref.get("license", "unknown"),
                "topics": ref.get("topics", []),
                "chunk_refs": ref.get("chunk_refs", []),
            }
            session.execute(
                pg_insert(ReferenceMaterial)
                .values(**ref_values)
                .on_conflict_do_nothing(index_elements=["source_id"])
            )

        session.commit()


def main() -> None:
    root = Path(__file__).resolve().parents[3]
    default_files = [
        root / "docs" / "data" / "sample-ss1-math-first-term.json",
        root / "docs" / "data" / "sample-ss1-further-math-first-term.json",
    ]

    for file_path in default_files:
        if not file_path.exists():
            raise FileNotFoundError(f"Missing dataset file: {file_path}")
        seed_dataset(load_dataset(file_path))

    print("Seeded curriculum datasets.")


if __name__ == "__main__":
    main()
