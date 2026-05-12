import asyncio
import re

from sqlalchemy import select, text, update

from app.db.session import AsyncSessionLocal, engine
from app.domains.artefacts.core.infrastructure.models import ArtefactBuildJob, ArtefactPlan
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.learners.models import LearnerProfile
from app.shared.ids import PublicIdPrefix, new_public_id


async def migrate_code_and_id():
    # Use raw SQL to add column if not exists (sqlite/postgres compatible-ish check)
    # Actually, SQLAlchemy might not have created the column yet.
    # We rely on the column being added to the model and reflected
    # in the DB. Attempt to add column via raw SQL as a fallback.

    async with engine.begin() as conn:
        try:
            await conn.execute(text("ALTER TABLE student_profiles ADD COLUMN code VARCHAR(64)"))
            await conn.execute(
                text("CREATE UNIQUE INDEX ix_student_profiles_code ON student_profiles (code)")
            )
        except Exception as e:
            print(f"Column might already exist: {e}")

    async with AsyncSessionLocal() as session:
        result = await session.execute(select(LearnerProfile))
        learners = result.scalars().all()

        print(f"Found {len(learners)} learners to migrate.")
        updated_count = 0

        for learner in learners:
            old_id = learner.student_id

            is_friendly_code = not old_id.startswith("ST-") and re.match(r"^[a-z0-9-]+$", old_id)

            if is_friendly_code:
                code = old_id
                new_id = new_public_id(PublicIdPrefix.LEARNER)

                print(f"Migrating {learner.full_name}: ID {old_id} -> Code {code}, New ID {new_id}")

                learner.code = code
                learner.student_id = new_id

                await session.execute(
                    update(ExitTicketSubmission)
                    .where(ExitTicketSubmission.student_id == old_id)
                    .values(student_id=new_id)
                )
                await session.execute(
                    update(ArtefactPlan)
                    .where(ArtefactPlan.student_id == old_id)
                    .values(student_id=new_id)
                )
                await session.execute(
                    update(ArtefactBuildJob)
                    .where(ArtefactBuildJob.student_id == old_id)
                    .values(student_id=new_id)
                )

                updated_count += 1
            elif not learner.code:
                slug = learner.full_name.lower().strip().replace(" ", "-")
                slug = re.sub(r"[^a-z0-9-]", "", slug)
                learner.code = slug
                print(f"Backfilling code for {learner.full_name}: {slug}")
                updated_count += 1

        await session.commit()
        print(f"Successfully migrated {updated_count} learners.")


if __name__ == "__main__":
    try:
        asyncio.run(migrate_code_and_id())
    except Exception as e:
        print(f"Error: {e}")
