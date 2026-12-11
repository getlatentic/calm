"""A guest who signs in with Google keeps what they made, in a new account or one they have."""

from __future__ import annotations

import uuid
from datetime import timedelta
from urllib.parse import urlsplit

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import LessonPlan
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.school.models import SchoolMember
from app.domains.school.models.structure import School
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.domains.users.application import google_sign_in, new_teacher
from app.domains.users.application.google_sign_in import (
    hand_off_google_sign_in,
    open_handed_off_session,
)
from app.domains.users.application.guest_handover import new_claim
from app.domains.users.application.guest_teachers import open_guest_session
from app.domains.users.application.sign_in_accounts import GoogleIdentity
from app.domains.users.infrastructure.guest_handover_store import SqlAlchemyGuestHandover
from app.domains.users.infrastructure.guest_store import SqlAlchemyGuestStore
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.domains.users.models import GuestTeacher, SignInSession, User
from app.shared.auth import actor_for_session
from app.shared.roles import ROLE_ANONYMOUS, ROLE_STUDENT
from app.shared.time import utc_now
from tests.google_support import back_from_google, fake_google, to_google
from tests.template_curricula import add_template_curricula

pytestmark = pytest.mark.asyncio

ADA = GoogleIdentity(uid="google-ada", email="ada@example.org", name="Ada Obi")


@pytest.fixture(autouse=True)
def _no_role_grants(monkeypatch: pytest.MonkeyPatch) -> None:
    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        return None

    monkeypatch.setattr(google_sign_in, "grant_role_to_user", grant)
    monkeypatch.setattr(new_teacher, "grant_role_to_user", grant)


async def _guest(db: AsyncSession) -> tuple[uuid.UUID, str]:
    """A guest with their class and a plan they made, and their session token."""
    await add_template_curricula(db, "Mathematics")
    accounts = SqlAlchemySignInAccounts(db)
    opened = await open_guest_session(
        db,
        SqlAlchemyGuestStore(db),
        accounts,
        SqlAlchemyClassSetup(db),
        address="203.0.113.7",
        now=utc_now(),
    )
    actor = await actor_for_session(db, opened.session_token)
    assert actor.teacher_id is not None
    workspace = await db.scalar(
        select(TeacherWorkspace).where(TeacherWorkspace.teacher_id == actor.teacher_id)
    )
    assert workspace is not None, "a guest is given a class"
    week = SchemeOfWork(
        id=uuid.uuid4(),
        term_class_subject_id=workspace.term_class_subject_id,
        week_number=99,
        title="Week 99",
    )
    period = LessonPeriod(id=uuid.uuid4(), scheme_of_work_id=week.id, period_number=1)
    plan = LessonPlan(
        plan_id=f"LP-{uuid.uuid4().hex[:8]}",
        lesson_period_id=period.id,
        title="Fractions",
        subject="Mathematics",
        track="General",
        grade="JSS1",
        created_by=str(actor.teacher_id),
    )
    db.add(week)
    await db.flush()
    db.add(period)
    await db.flush()
    db.add(plan)
    await db.commit()
    return actor.teacher_id, opened.session_token


async def _sign_in(
    db: AsyncSession, claim: str | None, identity: GoogleIdentity = ADA
) -> uuid.UUID:
    accounts = SqlAlchemySignInAccounts(db)
    code = await hand_off_google_sign_in(
        db,
        accounts,
        SqlAlchemyClassSetup(db),
        identity,
        guests=SqlAlchemyGuestHandover(db),
        guest_claim=claim,
    )
    signed_in = await open_handed_off_session(db, accounts, code)
    assert signed_in is not None
    actor = await actor_for_session(db, signed_in.session_token)
    assert actor.teacher_id is not None
    return actor.teacher_id


async def _claim(db: AsyncSession, guest_id: uuid.UUID) -> str:
    claim = await new_claim(SqlAlchemyGuestHandover(db), guest_id, utc_now())
    assert claim is not None
    await db.commit()
    return claim


async def _owned_names(db: AsyncSession, user_id: uuid.UUID) -> list[str]:
    owned = select(SchoolMember.school_id).where(
        SchoolMember.user_id == user_id, SchoolMember.role == WorkspaceRole.OWNER
    )
    return sorted(await db.scalars(select(School.name).where(School.id.in_(owned))))


async def test_a_new_google_account_takes_over_the_guest_and_everything_stays_where_it_is(
    db: AsyncSession,
) -> None:
    guest_id, guest_token = await _guest(db)

    owner = await _sign_in(db, await _claim(db, guest_id))

    user = await db.get(User, owner, populate_existing=True)
    assert owner == guest_id, "the guest's own account becomes the Google one"
    assert user is not None and user.email == ADA.email and user.full_name == ADA.name
    assert await db.scalar(select(GuestTeacher).where(GuestTeacher.user_id == owner)) is None
    assert await _owned_names(db, owner) == ["Ada Obi's classes"]
    assert (await actor_for_session(db, guest_token)).role == ROLE_ANONYMOUS, (
        "the guest's session ends; the Google one replaces it"
    )


async def test_an_account_that_exists_is_given_the_guests_workspace_class_and_plans(
    db: AsyncSession,
) -> None:
    ada = await _sign_in(db, None)
    guest_id, _token = await _guest(db)

    owner = await _sign_in(db, await _claim(db, guest_id))

    assert owner == ada
    assert await db.get(User, guest_id, populate_existing=True) is None
    assert await _owned_names(db, ada) == ["Ada Obi's classes", "Ada Obi's guest classes"]
    taught = await db.scalars(select(TeacherWorkspace.teacher_id))
    assert set(taught) == {ada}
    plans = await db.scalars(select(LessonPlan.created_by))
    assert set(plans) == {str(ada)}


async def test_a_claim_works_once_and_not_after_it_ends(db: AsyncSession) -> None:
    guest_id, _token = await _guest(db)
    claim = await _claim(db, guest_id)
    await db.execute(
        update(GuestTeacher)
        .where(GuestTeacher.user_id == guest_id)
        .values(claim_expires_at=utc_now() - timedelta(seconds=1))
    )
    await db.commit()

    owner = await _sign_in(db, claim)

    assert owner != guest_id
    assert await db.scalar(select(GuestTeacher.user_id).where(GuestTeacher.user_id == guest_id))
    assert await _sign_in(db, claim) == owner, "an ended claim moves nothing"


async def test_a_learner_signing_in_from_a_guest_class_leaves_the_guests_work_alone(
    db: AsyncSession,
) -> None:
    learner = User(auth_id=f"google|{ADA.uid}", email=ADA.email, role=ROLE_STUDENT)
    db.add(learner)
    guest_id, _token = await _guest(db)

    owner = await _sign_in(db, await _claim(db, guest_id))

    assert owner == learner.id
    assert await db.scalar(select(GuestTeacher.user_id).where(GuestTeacher.user_id == guest_id))


async def test_only_a_guest_is_given_a_claim(db: AsyncSession) -> None:
    ada = await _sign_in(db, None)

    assert await new_claim(SqlAlchemyGuestHandover(db), ada, utc_now()) is None
    assert await db.scalar(select(SignInSession.user_id).where(SignInSession.user_id == ada))


async def test_through_the_api_a_guest_claims_signs_in_with_google_and_keeps_their_class(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.main import app

    google = fake_google(monkeypatch)
    guest_id, guest_token = await _guest(db)
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            as_guest = {"Authorization": f"Bearer {guest_token}"}
            claimed = await http.post("/auth/guest-teacher/claim", headers=as_guest)
            claim = claimed.json()["guest_claim"]
            sent = await to_google(http, google, guest_claim=claim)
            back = await back_from_google(http, code="google-code", state=sent["state"])
            code = urlsplit(back.headers["location"]).fragment.removeprefix("code=")
            handed = await http.post("/auth/oidc/handoff", json={"code": code})
            bearer = {"Authorization": f"Bearer {handed.json()['session_token']}"}
            me = (await http.get("/auth/me", headers=bearer)).json()
            again = await http.post("/auth/guest-teacher/claim", headers=bearer)
    finally:
        app.dependency_overrides.pop(get_db, None)

    assert claimed.status_code == 200, claimed.text
    assert me["teacher_id"] == str(guest_id) and me["is_guest"] is False
    assert me["email"] == "ada@example.org"
    assert again.status_code == 403, "a signed-in teacher has no guest work to claim"
