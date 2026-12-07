"""Seed the minimal persona set onto a freshly-baselined database.

Creates these accounts, with the same role-driven side effects as admin onboarding (casbin
grant; rater profile for the rater; learner-profile binding for students). Each run gives
every persona a new access code and writes the codes to ``apps/backend/.seed-codes.json``
(gitignored), where Cypress and the visual tests read them:

    student-1, student-2, student-3   (bound to fresh JSS1 learner profiles)
    teacher-1                         (workspace assigned later under Setup)
    researcher                        (research_manager — global wildcard)
    rater-1                           (+ EvaluationRater row)
    admin

The JSS1 baseline (``seed_jss1_curriculum``) ships a 10-name sample roster;
this script REPLACES any login-less roster learners in the JSS1 class with the
three bound student profiles, so the class contains exactly the seeded
personas. Idempotent, except that the access codes are new each run.

Usage:
    cd apps/backend
    uv run python scripts/seeds/seed_minimal_users.py
"""

from __future__ import annotations

import asyncio
import json
import logging
import sys

from dotenv import load_dotenv

from app.config import BACKEND_DIR

load_dotenv(override=False)

if str(BACKEND_DIR) not in sys.path:
    sys.path.append(str(BACKEND_DIR))

from sqlalchemy import delete, select  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession  # noqa: E402

import app.db.metadata  # noqa: F401, E402  (register ORM models)
from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.domains.evaluation.infrastructure.models import EvaluationRater  # noqa: E402
from app.domains.evaluation.infrastructure.repository import EvaluationRepository  # noqa: E402
from app.domains.learners.models import LearnerProfile  # noqa: E402
from app.domains.school.models.structure import Class  # noqa: E402
from app.domains.users.application.access_codes import (  # noqa: E402
    login_name,
    new_access_code,
    persona_email,
)
from app.domains.users.application.service import (  # noqa: E402
    UserApplicationService,
)
from app.domains.users.models import User  # noqa: E402
from app.shared.authz import grant_role_to_user  # noqa: E402
from app.shared.ids import PublicIdPrefix, new_public_id  # noqa: E402
from app.shared.roles import (  # noqa: E402
    ROLE_ADMIN,
    ROLE_RATER,
    ROLE_RESEARCH_MANAGER,
    ROLE_STUDENT,
    ROLE_TEACHER,
)

logging.basicConfig(level=logging.INFO, stream=sys.stdout, format="%(message)s")
logger = logging.getLogger("seed_minimal_users")

#: The file the personas' access codes are written to.
CODES_FILE = BACKEND_DIR / ".seed-codes.json"

PERSONAS: list[tuple[str, str, str]] = [
    # (name, full name, role)
    ("student-1", "Student One", ROLE_STUDENT),
    ("student-2", "Student Two", ROLE_STUDENT),
    ("student-3", "Student Three", ROLE_STUDENT),
    ("teacher-1", "Teacher One", ROLE_TEACHER),
    ("researcher", "Researcher", ROLE_RESEARCH_MANAGER),
    ("rater-1", "Rater One", ROLE_RATER),
    ("admin", "Admin", ROLE_ADMIN),
]


async def _jss1_class(db: AsyncSession) -> Class:
    klass = (await db.execute(select(Class))).scalars().first()
    if klass is None:
        raise SystemExit("no class found — run scripts/seeds/seed_jss1_curriculum.py first")
    return klass


async def _replace_roster_with(
    db: AsyncSession, klass: Class, student_codes: list[str]
) -> dict[str, LearnerProfile]:
    """Drop login-less roster learners; ensure one profile per student persona."""
    await db.execute(
        delete(LearnerProfile).where(
            LearnerProfile.class_id == klass.id,
            LearnerProfile.user_id.is_(None),
            LearnerProfile.code.is_(None),
        )
    )
    profiles: dict[str, LearnerProfile] = {}
    for index, code in enumerate(student_codes, start=1):
        existing = (
            (await db.execute(select(LearnerProfile).where(LearnerProfile.code == code)))
            .scalars()
            .first()
        )
        if existing is not None:
            profiles[code] = existing
            continue
        profile = LearnerProfile(
            student_id=new_public_id(PublicIdPrefix.LEARNER),
            full_name=f"Student {('One', 'Two', 'Three')[index - 1]}",
            grade="JSS1",
            track="General",
            class_id=klass.id,
            language_level="simple",
            pace_preference="moderate",
            time_budget_minutes=40,
        )
        db.add(profile)
        profiles[code] = profile
    await db.flush()
    return profiles


async def main() -> None:
    service = UserApplicationService()
    codes: dict[str, str] = {}
    async with AsyncSessionLocal() as db:
        klass = await _jss1_class(db)
        student_names = [name for name, _, role in PERSONAS if role == ROLE_STUDENT]
        profiles = await _replace_roster_with(db, klass, student_names)

        for name, full_name, role in PERSONAS:
            email = persona_email(name)
            user = await service.repository.get_user_by_email(db, email)
            if user is None:
                issued = new_access_code()
                user = await service.create_user(
                    db=db, email=email, full_name=full_name, role=role, access_code_hash=issued.hash
                )
                await _stage_role_profile(db, user, role, full_name, profiles.get(name), name)
                codes[name] = issued.code
                logger.info("%s: created (%s)", name, role)
            else:
                codes[name] = await _new_code(service, db, user)
            # Same invariant as admin onboarding: a user without their grant
            # authenticates but 403s on every authz check.
            await grant_role_to_user(user_id=user.id, user_role=role)
    write_codes(codes)
    logger.info("Minimal personas seeded; their access codes are in %s", CODES_FILE)


async def _new_code(service: UserApplicationService, db: AsyncSession, user: User) -> str:
    """A new code for an existing persona; an older seed's persona becomes a code account."""
    user.auth_id = login_name(user.email or "", has_access_code=True)
    return await service.issue_access_code(db=db, user_id=user.id, manager_role="research_manager")


async def _stage_role_profile(
    db: AsyncSession,
    user: User,
    role: str,
    full_name: str,
    profile: LearnerProfile | None,
    name: str,
) -> None:
    if role == ROLE_RATER:
        await EvaluationRepository(db).stage_rater(
            EvaluationRater(
                rater_id=new_public_id(PublicIdPrefix.EVALUATION_RATER),
                display_name=full_name,
                user_id=user.id,
            )
        )
    if profile is not None:
        profile.user_id = user.id
        profile.code = name
    await db.commit()


def write_codes(codes: dict[str, str]) -> None:
    """Keep the codes where local tools read them; readable by this user only."""
    CODES_FILE.write_text(json.dumps(codes, indent=2) + "\n", encoding="utf-8")
    CODES_FILE.chmod(0o600)


async def _seed() -> None:
    try:
        await main()
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(_seed())
