
import collections
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from app.db.base import Base
from app.domains.school.models.teacher import Teacher, TeacherWorkspace
from app.domains.curriculum.models.syllabus import TermClassSubject

# Setup DB connection
SQLALCHEMY_DATABASE_URL = "postgresql+psycopg://plan_to_tutor:plan_to_tutor@localhost:5433/plan_to_tutor"
engine = create_engine(SQLALCHEMY_DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def debug_db():
    db = SessionLocal()
    try:
        print("--- Teachers ---")
        teachers = db.scalars(select(Teacher)).all()
        for t in teachers:
            print(f"Teacher: {t.full_name} (Auth: {t.auth_id}) ID: {t.id}")

        print("\n--- Workspaces ---")
        workspaces = db.scalars(
            select(TeacherWorkspace).join(Teacher).order_by(Teacher.full_name)
        ).all()

        by_teacher = collections.defaultdict(list)
        for ws in workspaces:
            by_teacher[ws.teacher.full_name].append(ws)

        for teacher_name, ws_list in by_teacher.items():
            print(f"\nTeacher: {teacher_name}")
            for ws in ws_list:
                tcs = ws.term_class_subject
                c_name = tcs.course.name if tcs and tcs.course else "???"
                term = tcs.term if tcs else "???"
                print(f"  - WS ID: {ws.id} | Course: {c_name} | Term: {term}")

    finally:
        db.close()

if __name__ == "__main__":
    debug_db()
