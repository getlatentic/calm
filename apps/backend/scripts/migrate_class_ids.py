"""One-time script to migrate legacy student class_ids to proper UUIDs."""
from dotenv import load_dotenv

load_dotenv()


from app.db.session import SessionLocal  # noqa: E402
from app.domains.students.models.student import StudentProfile  # noqa: E402


def migrate_class_ids():
    # Explicit mapping based on DB inspection
    class_mapping = {
        # Class A, SS1
        "SS1-A": "c0253303-d361-4034-ad56-49341e9e5ebd",
        # Class B, SS1
        "SS1-B": "c9b50f84-418a-4dae-9939-d8a098752616",
        # Fallback to Class B, SS1 (Class C not found)
        "SS1-C": "c9b50f84-418a-4dae-9939-d8a098752616",
    }

    with SessionLocal() as db:
        print("Starting migration of legacy class IDs...")

        students = db.query(StudentProfile).filter(
            StudentProfile.class_id.in_(class_mapping.keys())
        ).all()
        updated_count = 0

        for s in students:
            if s.class_id in class_mapping:
                old_id = s.class_id
                new_id = class_mapping[old_id]
                s.class_id = new_id
                # print(f"Migrating {s.full_name}: {old_id} -> {new_id}")
                updated_count += 1

        if updated_count > 0:
            db.commit()
            print(f"Successfully migrated {updated_count} students to valid UUIDs.")
        else:
            print("No students found requiring migration.")

if __name__ == "__main__":
    migrate_class_ids()
