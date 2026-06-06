import os
import sys

# Add local app path
sys.path.append(os.getcwd())

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.domains.school.models.structure import Course
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import SchemeOfWork, TeacherWorkspace

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql+psycopg://plan_to_tutor:plan_to_tutor@localhost:5433/plan_to_tutor",
)


def check_workspaces():
    engine = create_engine(DATABASE_URL)
    session_local = sessionmaker(bind=engine)
    db = session_local()
    try:
        workspaces = db.query(TeacherWorkspace).all()
        print(f"Found {len(workspaces)} workspaces.")

        for ws in workspaces:
            tcs = (
                db.query(TermClassSubject)
                .filter(TermClassSubject.id == ws.term_class_subject_id)
                .first()
            )
            if not tcs:
                print(f"\nWorkspace (ID: {ws.id})")
                print("  -> TCS NOT FOUND for workspace")
                continue

            course = db.query(Course).filter(Course.id == tcs.course_id).first()
            if course:
                print(f"\nWorkspace (ID: {ws.id})")
                print(f"  - Term: {tcs.term}")
                print(f"  - Course ID: {tcs.course_id}")
                print(f"  -> Course: {course.name} (ID: {course.id})")
                print(f"     - Subject ID: {course.subject_id}")
                print(f"     - Grade ID: {course.grade_level_id}")

                schemes = (
                    db.query(SchemeOfWork)
                    .filter(SchemeOfWork.term_class_subject_id == tcs.id)
                    .all()
                )
                for scheme in schemes:
                    print(f"     -> Scheme Week {scheme.week_number}: {scheme.title}")
                if not schemes:
                    print("     -> NO SCHEMES FOUND")
            else:
                print(f"  -> COURSE NOT FOUND for TCS {tcs.id}")

    finally:
        db.close()


if __name__ == "__main__":
    check_workspaces()
