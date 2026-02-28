"""Seed synthetic student profiles from JSON."""
from __future__ import annotations

import json
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(override=True)

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

from sqlalchemy.dialects.postgresql import insert as pg_insert  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402
from app.domains.personalization.models.personalization import StudentProfile  # noqa: E402


def load_dataset(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def seed_students(dataset: dict) -> None:
    with SessionLocal() as session:
        for student in dataset["students"]:
            values = {
                "student_id": student["student_id"],
                "full_name": student["full_name"],
                "grade": student["grade"],
                "track": student["track"],
                "class_id": student.get("class_id"),
                "field_of_study": student.get("field_of_study"),
                "trade_subject": student.get("trade_subject"),
                "field_core_subjects": student.get("field_core_subjects"),
                "language_level": student.get("language_level"),
                "pace_preference": student.get("pace_preference"),
                "time_budget_minutes": student.get("time_budget_minutes"),
            }
            session.execute(
                pg_insert(StudentProfile)
                .values(**values)
                .on_conflict_do_nothing(index_elements=["student_id"])
            )
        session.commit()


if __name__ == "__main__":
    default_path = BASE_DIR.parents[1] / "docs" / "data" / "synthetic-students.json"
    dataset_path = Path(sys.argv[1]) if len(sys.argv) > 1 else default_path
    seed_students(load_dataset(dataset_path))
    print(f"Seeded students from {dataset_path}.")
