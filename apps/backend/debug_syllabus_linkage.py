import sys
import os

# Add local app path
sys.path.append(os.getcwd())

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.domains.personalization.models.teacher import TeacherWorkspace
from app.domains.personalization.models.structure import Course
from app.domains.personalization.models.syllabus import SchemeOfWork

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql+psycopg://plan_to_tutor:plan_to_tutor@localhost:5433/plan_to_tutor")

def check_workspaces():
    engine = create_engine(DATABASE_URL)
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()
    try:
        workspaces = db.query(TeacherWorkspace).all()
        print(f"Found {len(workspaces)} workspaces.")
        
        for ws in workspaces:
            course = db.query(Course).filter(Course.id == ws.course_id).first()
            if course:
                print(f"\nWorkspace (ID: {ws.id})")
                print(f"  - Term: {ws.term}")
                print(f"  - Course ID: {ws.course_id}")
                print(f"  -> Course: {course.name} (ID: {course.id})")
                print(f"     - Subject ID: {course.subject_id}")
                print(f"     - Grade ID: {course.grade_level_id}")
                
                schemes = db.query(SchemeOfWork).filter(SchemeOfWork.course_id == course.id).all()
                for scheme in schemes:
                    print(f"     -> Scheme: {scheme.term} (ID: {scheme.id})")
                    print(f"        - Week Count: {len(scheme.weeks)}")
                    if scheme.weeks:
                         print(f"        - Week 1 Topic: {scheme.weeks[0].topic}")
                if not schemes:
                    print(f"     -> NO SCHEMES FOUND")
            else:
                print(f"  -> COURSE NOT FOUND for workspace {ws.id}")

    finally:
        db.close()

if __name__ == "__main__":
    check_workspaces()
