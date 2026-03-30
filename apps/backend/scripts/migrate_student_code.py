import asyncio
import re
import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import sessionmaker

from app.db.session import engine
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.compiler.models.compiler import CompilerJob
from app.domains.personalization.models import PersonalizationProgram
from app.domains.students.models.student import StudentProfile


async def migrate_code_and_id():
    # Use raw SQL to add column if not exists (sqlite/postgres compatible-ish check)
    # Actually, SQLAlchemy might not have created the column yet.
    # We rely on the column being added to the model and reflected
    # in the DB. Attempt to add column via raw SQL as a fallback.

    async with engine.begin() as conn:
        try:
            await conn.execute(
                text("ALTER TABLE student_profiles ADD COLUMN code VARCHAR(64)")
            )
            await conn.execute(
                text(
                    "CREATE UNIQUE INDEX ix_student_profiles_code"
                    " ON student_profiles (code)"
                )
            )
        except Exception as e:
            print(f"Column might already exist: {e}")

    async_session = sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

    async with async_session() as session:
        # Fetch all students
        result = await session.execute(select(StudentProfile))
        students = result.scalars().all()

        print(f"Found {len(students)} students to migrate.")
        updated_count = 0

        for student in students:
            old_id = student.student_id  # This is currently "bola-ahmed"

            # Check if it looks like a code (not starting with ST- and valid format)
            is_friendly_code = not old_id.startswith("ST-") and re.match(r'^[a-z0-9-]+$', old_id)

            if is_friendly_code:
                # Move nice ID to code
                code = old_id
                # Generate new stable ID
                new_id = f"ST-{uuid.uuid4().hex[:8]}"

                print(f"Migrating {student.full_name}: ID {old_id} -> Code {code}, New ID {new_id}")

                # Update Profile
                student.code = code
                student.student_id = new_id

                # Cascade to related tables
                await session.execute(
                    update(ExitTicketSubmission)
                    .where(ExitTicketSubmission.student_id == old_id)
                    .values(student_id=new_id)
                )
                await session.execute(
                    update(PersonalizationProgram)
                    .where(PersonalizationProgram.student_id == old_id)
                    .values(student_id=new_id)
                )
                await session.execute(
                    update(CompilerJob)
                    .where(CompilerJob.student_id == old_id)
                    .values(student_id=new_id)
                )

                updated_count += 1
            elif not student.code:
                 # It's an old ST- ID but no code?
                 # Generate code from name
                 slug = student.full_name.lower().strip().replace(" ", "-")
                 slug = re.sub(r'[^a-z0-9-]', '', slug)
                 student.code = slug
                 print(f"Backfilling code for {student.full_name}: {slug}")
                 updated_count += 1

        await session.commit()
        print(f"Successfully migrated {updated_count} students.")

if __name__ == "__main__":
    from sqlalchemy import text
    from sqlalchemy.ext.asyncio import AsyncSession
    try:
        asyncio.run(migrate_code_and_id())
    except Exception as e:
        print(f"Error: {e}")
