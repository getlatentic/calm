"""A new teacher: their account, their own workspace, and a class in it when one can be made."""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.application.class_setup import set_up_first_class
from app.domains.school.application.class_setup_ports import ClassSetupStore
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.personal_workspace import create_personal_workspace
from app.domains.school.application.workspaces import Person
from app.domains.users.application.sign_in_accounts import ROLE_TEACHER, Account, SignInAccounts
from app.shared.authz import grant_role_to_user
from app.shared.time import utc_now

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class NewTeacher:
    auth_id: str
    email: str
    #: How the workspace and class name them.
    name: str
    full_name: str | None


async def first_class(classes: ClassSetupStore, school_id: uuid.UUID, teacher: Person) -> None:
    """Set up the teacher's class when nothing needs choosing; else class setup asks them."""
    try:
        await set_up_first_class(
            classes, school_id=school_id, caller=teacher, today=utc_now().date()
        )
    except (SchoolApplicationError, LookupError):
        # The account still works: the teacher sets the class up themselves.
        await classes.rollback()
        logger.exception("no class was set up for %s", teacher.user_id)


async def add_teacher(
    db: AsyncSession, accounts: SignInAccounts, teacher: NewTeacher
) -> tuple[Account, uuid.UUID]:
    """The teacher's account and own workspace, in the caller's transaction; not committed."""
    account = await accounts.add_teacher(
        auth_id=teacher.auth_id, email=teacher.email, full_name=teacher.full_name
    )
    school_id = await create_personal_workspace(
        db, teacher_id=account.user_id, teacher_name=teacher.name
    )
    return account, school_id


async def welcome_teacher(
    classes: ClassSetupStore, account: Account, school_id: uuid.UUID, teacher: NewTeacher
) -> None:
    """After the account is committed: the teacher's role, and their class when one can be made."""
    await grant_role_to_user(user_id=account.user_id, user_role=ROLE_TEACHER)
    await first_class(classes, school_id, Person(account.user_id, teacher.name, teacher.email))


async def create_teacher(
    db: AsyncSession, accounts: SignInAccounts, classes: ClassSetupStore, teacher: NewTeacher
) -> Account:
    try:
        account, school_id = await add_teacher(db, accounts, teacher)
        await db.commit()
    except Exception:
        # Nothing of a half-made account stays: no user without a workspace of their own.
        await db.rollback()
        raise
    await welcome_teacher(classes, account, school_id, teacher)
    return account
