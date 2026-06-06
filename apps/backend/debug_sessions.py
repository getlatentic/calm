import os

from app.db.session import SessionLocal
from app.domains.curriculum.models.curriculum import ClassSession

os.environ["DATABASE_URL"] = "postgresql+psycopg://postgres:postgres@localhost:5433/plan_to_tutor"


def list_sessions():
    db = SessionLocal()
    try:
        s = db.query(ClassSession).first()
        if s:
            print(f"Session: {s.session_id}")
            print(f"  Subject: {s.subject}")
            print(f"  Grade: {s.grade}")
            print(f"  Term: {s.term}")
            print(f"  Week: {s.week}")
            print(f"  Day: {s.day_index}")
            print(f"  Topic Key: {s.topic_key}")
            print(f"  Subtopic: {s.subtopic_id}")
    finally:
        db.close()


if __name__ == "__main__":
    list_sessions()
