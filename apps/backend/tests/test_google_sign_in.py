"""Signing in with Google: who gets in, what a new teacher is given, and how a session ends."""

from __future__ import annotations

import uuid
from datetime import timedelta

import pytest
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.school.models import SchoolMember
from app.domains.school.models.structure import Class, School
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.application import google_sign_in, new_teacher
from app.domains.users.application.google_sign_in import (
    SignedIn,
    hand_off_google_sign_in,
    open_handed_off_session,
    sign_out,
)
from app.domains.users.application.sign_in_accounts import (
    EmailInUseError,
    GoogleIdentity,
)
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.domains.users.models import SignInHandoff, SignInSession, User
from app.shared.auth import actor_for_session
from app.shared.roles import ROLE_ANONYMOUS
from app.shared.time import utc_now

ADA = GoogleIdentity(uid="google-ada", email="ada@example.org", name="Ada Obi")


async def _sign_in(db: AsyncSession, identity: GoogleIdentity = ADA) -> SignedIn:
    accounts = SqlAlchemySignInAccounts(db)
    code = await hand_off_google_sign_in(db, accounts, SqlAlchemyClassSetup(db), identity)
    signed_in = await open_handed_off_session(db, accounts, code)
    assert signed_in is not None
    return signed_in


@pytest.fixture(autouse=True)
def grants(monkeypatch: pytest.MonkeyPatch) -> list[tuple[uuid.UUID, str]]:
    granted: list[tuple[uuid.UUID, str]] = []

    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        granted.append((user_id, user_role))

    monkeypatch.setattr(google_sign_in, "grant_role_to_user", grant)
    monkeypatch.setattr(new_teacher, "grant_role_to_user", grant)
    return granted


@pytest.mark.asyncio
async def test_a_new_person_becomes_a_teacher_who_owns_a_workspace_with_no_class_to_choose(
    db: AsyncSession, grants: list
) -> None:
    signed_in = await _sign_in(db)

    user = await db.get(User, signed_in.user_id)
    assert user is not None
    assert user.role == "teacher" and user.auth_id == "google|google-ada"
    assert grants == [(user.id, "teacher")]
    [membership] = list(
        await db.scalars(select(SchoolMember).where(SchoolMember.user_id == user.id))
    )
    own_school = await db.get(School, membership.school_id)
    assert own_school is not None
    assert membership.role is WorkspaceRole.OWNER
    assert own_school.name == "Ada Obi's classes"
    assert (own_school.kind, own_school.code[:2]) == ("personal", "T-")
    assert list(await db.scalars(select(Class).where(Class.school_id == own_school.id))) == []
    assert (
        list(
            await db.scalars(select(TeacherWorkspace).where(TeacherWorkspace.teacher_id == user.id))
        )
        == []
    ), "with no curriculum to set a class up from, the teacher sets one up later"
    actor = await actor_for_session(db, signed_in.session_token)
    assert (actor.role, actor.teacher_id) == ("teacher", user.id)


@pytest.mark.asyncio
async def test_signing_in_again_reaches_the_same_account_and_keeps_both_sessions(
    db: AsyncSession,
) -> None:
    first = await _sign_in(db)

    second = await _sign_in(db)

    assert second.user_id == first.user_id
    assert second.session_token != first.session_token
    schools = list(await db.scalars(select(School)))
    assert len(schools) == 1
    for token in (first.session_token, second.session_token):
        assert (await actor_for_session(db, token)).teacher_id == first.user_id


@pytest.mark.asyncio
async def test_a_code_account_with_the_same_email_is_not_signed_into_with_google(
    db: AsyncSession,
) -> None:
    """An admin typed that email; it proves nothing about who owns the Google account."""
    researcher = User(
        auth_id="key|ada@example.org",
        email="ada@example.org",
        full_name="Ada",
        role="research_manager",
    )
    db.add(researcher)
    await db.commit()

    with pytest.raises(EmailInUseError):
        await _sign_in(db)

    await db.refresh(researcher)
    assert researcher.auth_id == "key|ada@example.org", "the code account keeps its own sign-in"
    assert list(await db.scalars(select(School))) == []


@pytest.mark.asyncio
async def test_staff_an_admin_added_by_email_sign_in_with_google_in_their_role(
    db: AsyncSession, grants: list
) -> None:
    researcher = User(
        auth_id="email|ada@example.org",
        email="ada@example.org",
        full_name="Ada",
        role="research_manager",
    )
    db.add(researcher)
    await db.commit()

    signed_in = await _sign_in(db)

    assert signed_in.user_id == researcher.id
    assert (await actor_for_session(db, signed_in.session_token)).role == "research_manager"
    assert grants == [], "no teacher role and no personal workspace for staff"
    assert list(await db.scalars(select(School))) == []
    await db.refresh(researcher)
    assert researcher.auth_id == "google|google-ada", "the Google account now names the login"


@pytest.mark.asyncio
async def test_a_teacher_from_firebase_sign_in_keeps_their_account(db: AsyncSession) -> None:
    teacher = User(
        auth_id="google|Xf3aFirebaseUid0000000000", email="ada@example.org", role="teacher"
    )
    db.add(teacher)
    await db.commit()

    signed_in = await _sign_in(db)
    again = await _sign_in(db, GoogleIdentity(uid="google-ada", email="ada@new.example", name=None))

    await db.refresh(teacher)
    assert signed_in.user_id == teacher.id and teacher.auth_id == "google|google-ada"
    assert again.user_id == teacher.id, "found by the Google account once its email changes"


@pytest.mark.asyncio
async def test_a_session_ends_when_signed_out_or_expired(db: AsyncSession) -> None:
    out = await _sign_in(db)
    old = await _sign_in(db)

    await sign_out(db, SqlAlchemySignInAccounts(db), out.session_token)
    await db.execute(
        update(SignInSession)
        .where(SignInSession.user_id == old.user_id)
        .values(expires_at=utc_now() - timedelta(minutes=1))
    )
    await db.commit()

    assert (await actor_for_session(db, out.session_token)).role == ROLE_ANONYMOUS
    assert (await actor_for_session(db, old.session_token)).role == ROLE_ANONYMOUS


@pytest.mark.asyncio
async def test_a_handoff_code_opens_one_session_and_only_while_fresh(db: AsyncSession) -> None:
    accounts = SqlAlchemySignInAccounts(db)
    stale = [
        await hand_off_google_sign_in(db, accounts, SqlAlchemyClassSetup(db), ADA) for _ in range(2)
    ]
    await db.execute(update(SignInHandoff).values(expires_at=utc_now() - timedelta(seconds=1)))
    fresh = await hand_off_google_sign_in(db, accounts, SqlAlchemyClassSetup(db), ADA)

    first = await open_handed_off_session(db, accounts, fresh)
    replayed = await open_handed_off_session(db, accounts, fresh)

    assert first is not None and replayed is None
    for code in stale:
        assert await open_handed_off_session(db, accounts, code) is None
    assert list(await db.scalars(select(SignInHandoff))) == [], "expired codes are swept"


@pytest.mark.asyncio
@pytest.mark.parametrize("role", ["admin", "teacher"])
async def test_an_admin_or_teacher_added_before_workspaces_gets_one_at_their_next_sign_in(
    db: AsyncSession, role: str
) -> None:
    added = User(
        auth_id="email|ada@example.org", email="ada@example.org", full_name="Ada Obi", role=role
    )
    db.add(added)
    await db.commit()

    await _sign_in(db)
    await _sign_in(db)

    owned = list(
        await db.scalars(
            select(SchoolMember).where(
                SchoolMember.user_id == added.id, SchoolMember.role == WorkspaceRole.OWNER
            )
        )
    )
    assert len(owned) == 1, "one workspace of their own, made once"
    promoted = await db.get(User, added.id)
    assert promoted is not None and promoted.role == role


@pytest.mark.asyncio
async def test_a_researcher_gets_no_workspace_at_sign_in(db: AsyncSession) -> None:
    added = User(
        auth_id="email|ada@example.org",
        email="ada@example.org",
        full_name="Ada",
        role="research_manager",
    )
    db.add(added)
    await db.commit()

    await _sign_in(db)

    assert (
        list(await db.scalars(select(SchoolMember).where(SchoolMember.user_id == added.id))) == []
    )


@pytest.mark.asyncio
async def test_an_email_that_moved_to_another_google_account_does_not_open_the_old_account(
    db: AsyncSession,
) -> None:
    previous = User(auth_id="google|1111", email="ada@example.org", role="teacher")
    db.add(previous)
    await db.commit()
    newcomer = GoogleIdentity(uid="2222", email="ada@example.org", name="Someone Else")

    with pytest.raises(EmailInUseError):
        await _sign_in(db, newcomer)

    await db.refresh(previous)
    assert previous.auth_id == "google|1111", "the account stays with its Google account"
    owner = GoogleIdentity(uid="1111", email="changed@example.org", name=None)
    assert (await _sign_in(db, owner)).user_id == previous.id


@pytest.mark.asyncio
async def test_signing_in_again_makes_the_teacher_role_grant_a_failed_first_sign_in_left(
    db: AsyncSession, grants: list
) -> None:
    teacher = User(auth_id="google|1111", email="ada@example.org", role="teacher")
    db.add(teacher)
    await db.commit()

    await _sign_in(db, GoogleIdentity(uid="1111", email="ada@example.org", name=None))

    assert grants == [(teacher.id, "teacher")]


@pytest.mark.asyncio
async def test_two_sign_ins_at_once_make_one_workspace_and_neither_fails(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    teacher = User(auth_id="google|1111", email="ada@example.org", role="teacher")
    db.add(teacher)
    await db.commit()
    teacher_id = teacher.id
    owns = iter([False, True])

    async def _owns_after_the_other_sign_in(*_args: object) -> bool:
        return next(owns)

    async def _workspace_code_taken(*_args: object, **_kwargs: object) -> uuid.UUID:
        raise IntegrityError("insert", {}, Exception("duplicate code"))

    monkeypatch.setattr(google_sign_in, "owns_a_workspace", _owns_after_the_other_sign_in)
    monkeypatch.setattr(google_sign_in, "create_personal_workspace", _workspace_code_taken)

    signed_in = await _sign_in(db, GoogleIdentity(uid="1111", email="ada@example.org", name=None))

    assert signed_in.user_id == teacher_id
