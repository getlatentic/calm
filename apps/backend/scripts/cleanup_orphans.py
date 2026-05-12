"""Script to clean up orphaned student class_ids before foreign key migration."""

from dotenv import load_dotenv

load_dotenv()

from sqlalchemy import text  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402


def cleanup_orphans():
    with SessionLocal() as db:
        # 1. Get a valid fallback class UUID
        result = db.execute(text("SELECT id FROM classes LIMIT 1"))
        fallback_row = result.fetchone()
        if not fallback_row:
            print("Error: No classes found to use as fallback!")
            return

        fallback_id = str(fallback_row[0])
        print(f"Using fallback class ID: {fallback_id}")

        # 2. Find orphaned students (class_id not in classes)
        # Cast class_id to uuid in subquery; simplest approach:
        # UPDATE ... SET class_id = fallback
        # WHERE class_id NOT IN (SELECT id::text FROM classes)

        # Count orphans first
        count_result = db.execute(
            text(
                "SELECT count(*) FROM student_profiles "
                "WHERE class_id IS NOT NULL "
                "AND class_id NOT IN (SELECT id::text FROM classes)"
            )
        )
        orphan_count = count_result.scalar()

        if orphan_count == 0:
            print("No orphaned students found.")
            return

        print(f"Found {orphan_count} students with invalid class_ids.")

        # 3. Update orphans to fallback
        # Explicitly casting fallback_id to text to match current schema
        db.execute(
            text(
                "UPDATE student_profiles "
                "SET class_id = :fallback "
                "WHERE class_id IS NOT NULL "
                "AND class_id NOT IN (SELECT id::text FROM classes)"
            ),
            {"fallback": fallback_id},
        )

        db.commit()
        print(f"Successfully updated {orphan_count} orphaned students to class {fallback_id}")


if __name__ == "__main__":
    cleanup_orphans()
