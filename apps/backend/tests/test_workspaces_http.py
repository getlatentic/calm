"""A workspace's owner invites a teacher by email; only that person joins, and can be removed.

Through the real routes and the real database; only the caller and the email service are
stood in for.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from dataclasses import replace
from datetime import timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.school.application import workspaces
from app.domains.school.application.workspace_ports import InviteEmail, InviteRecord
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.infrastructure import invite_mailer
from app.domains.school.infrastructure.workspace_store import SqlAlchemyWorkspaceStore
from app.domains.school.models import (
    Class,
    Course,
    School,
    SchoolInvite,
    SchoolMember,
    TermClassSubject,
)
from app.domains.school.models.core import GradeLevel, Subject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.models import User
from app.main import app
from app.shared.auth import Actor, get_actor
from app.shared.authz import user_owns_workspace
from app.shared.time import utc_now

APP_ORIGIN = {"Origin": "http://localhost:3000"}


class _Sent:
    def __init__(self) -> None:
        self.emails: list[InviteEmail] = []


@pytest.fixture
def sent(monkeypatch: pytest.MonkeyPatch) -> _Sent:
    sent = _Sent()

    async def send(self: object, email: InviteEmail) -> bool:
        sent.emails.append(email)
        return True

    monkeypatch.setattr(invite_mailer.CloudflareInviteMailer, "send", send)
    return sent


def _actor(user: User) -> Actor:
    return Actor(
        role="teacher",
        auth_id=user.auth_id,
        teacher_id=user.id,
        email=user.email,
        full_name=user.full_name,
    )


async def _person(db: AsyncSession, name: str) -> User:
    user = User(
        auth_id=f"google|{uuid.uuid4().hex}",
        email=f"{name.split()[0].lower()}-{uuid.uuid4().hex[:6]}@example.org",
        full_name=name,
        role="teacher",
    )
    db.add(user)
    await db.flush()
    return user


@pytest_asyncio.fixture
async def world(db: AsyncSession) -> dict[str, object]:
    """An owner's workspace with one class for one term; a teacher to invite; a stranger."""
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    owner, invitee, stranger = (
        await _person(db, "Ada Owner"),
        await _person(db, "Bisi Teacher"),
        await _person(db, "Chidi Stranger"),
    )
    school = School(name=f"Ada's classes {uuid.uuid4().hex[:6]}", code=f"T-{uuid.uuid4().hex[:16]}")
    db.add(school)
    await db.flush()
    classroom = Class(name="JSS1", school_id=school.id, grade_level_id=uuid.uuid4())
    db.add(classroom)
    await db.flush()
    grade = GradeLevel(name=f"JSS1-{uuid.uuid4().hex[:6]}", sequence=1)
    subject = Subject(name="Mathematics", code=f"M{uuid.uuid4().hex[:6]}", category="Science")
    db.add_all([grade, subject])
    await db.flush()
    course = Course(name="JSS1 Mathematics", subject_id=subject.id, grade_level_id=grade.id)
    db.add(course)
    await db.flush()
    offering = TermClassSubject(
        course_id=course.id, class_id=classroom.id, term="First Term", year="2026"
    )
    db.add(offering)
    await db.flush()
    db.add_all(
        [
            SchoolMember(school_id=school.id, user_id=owner.id, role=WorkspaceRole.OWNER),
            TeacherWorkspace(teacher_id=owner.id, term_class_subject_id=offering.id),
        ]
    )
    await db.commit()
    return {
        "owner": owner,
        "invitee": invitee,
        "stranger": stranger,
        "school": school.id,
        "teach": f"/workspaces/{school.id}/classes/{classroom.id}/subjects/{course.id}/teachers",
    }


@pytest_asyncio.fixture
async def client(
    db: AsyncSession, world: dict[str, object]
) -> AsyncIterator[tuple[AsyncClient, list[Actor]]]:
    caller = [_actor(world["owner"])]  # type: ignore[arg-type]

    async def _db() -> AsyncIterator[AsyncSession]:
        yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: caller[0]
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, caller
    finally:
        app.dependency_overrides.clear()


async def _invite(http: AsyncClient, school: object, email: str) -> dict[str, object]:
    response = await http.post(
        f"/workspaces/{school}/invites", json={"email": email}, headers=APP_ORIGIN
    )
    assert response.status_code == 200, response.text
    body: dict[str, object] = response.json()
    return body


def _token(link: object) -> str:
    return str(link).rsplit("/invites/", 1)[1]


@pytest.mark.asyncio
async def test_an_invited_teacher_joins_teaching_nothing_until_the_owner_assigns_a_subject(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], sent: _Sent, db: AsyncSession
) -> None:
    http, caller = client
    invitee = world["invitee"]

    invited = await _invite(http, world["school"], invitee.email.upper())  # type: ignore[attr-defined]

    assert str(invited["link"]).startswith("http://localhost:3000/invites/")
    assert invited["invite"]["emailed"] is True  # type: ignore[index]
    assert [e.to for e in sent.emails] == [invitee.email]  # type: ignore[attr-defined]
    assert sent.emails[0].link == invited["link"]
    caller[0] = _actor(invitee)  # type: ignore[arg-type]
    preview = (await http.get(f"/invites/{_token(invited['link'])}")).json()
    assert (preview["status"], preview["invited_by"]) == ("pending", "Ada Owner")

    accepted = await http.post(f"/invites/{_token(invited['link'])}/accept")

    assert accepted.status_code == 200, accepted.text
    mine = (await http.get("/workspaces")).json()
    assert [(w["id"], w["role"]) for w in mine] == [(str(world["school"]), "teacher")]
    assert (await http.get("/teaching/workspaces")).json() == [], "no subject until assigned"
    view = (await http.get(f"/workspaces/{world['school']}")).json()
    assert [m["role"] for m in view["members"]] == ["owner", "teacher"]
    assert view["invites"] == [], "a teacher does not see the owner's invitations"
    refused = await http.put(f"{world['teach']}/{invitee.id}")  # type: ignore[attr-defined]
    assert refused.status_code == 403, "a teacher does not assign subjects"

    caller[0] = _actor(world["owner"])  # type: ignore[arg-type]
    assigned = (await http.put(f"{world['teach']}/{invitee.id}")).json()  # type: ignore[attr-defined]

    [subject] = assigned["classes"][0]["subjects"]
    assert sorted(t["name"] for t in subject["teachers"]) == ["Ada Owner", "Bisi Teacher"]
    [class_workspace] = list(
        await db.scalars(
            select(TeacherWorkspace.id).where(TeacherWorkspace.teacher_id == invitee.id)  # type: ignore[attr-defined]
        )
    )
    assert await user_owns_workspace(user_id=invitee.id, workspace_id=class_workspace, db=db)  # type: ignore[attr-defined]
    caller[0] = _actor(invitee)  # type: ignore[arg-type]
    assert [w["id"] for w in (await http.get("/teaching/workspaces")).json()] == [
        str(class_workspace)
    ]


@pytest.mark.asyncio
async def test_only_the_person_invited_can_accept(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], sent: _Sent
) -> None:
    http, caller = client
    invited = await _invite(http, world["school"], world["invitee"].email)  # type: ignore[attr-defined]
    caller[0] = _actor(world["stranger"])  # type: ignore[arg-type]

    refused = await http.post(f"/invites/{_token(invited['link'])}/accept")

    assert refused.status_code == 403
    assert world["invitee"].email in refused.json()["detail"]  # type: ignore[attr-defined]
    assert (await http.get("/workspaces")).json() == []


@pytest.mark.asyncio
async def test_a_revoked_or_expired_invitation_no_longer_opens_the_workspace(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], sent: _Sent, db: AsyncSession
) -> None:
    http, caller = client
    revoked = await _invite(http, world["school"], world["invitee"].email)  # type: ignore[attr-defined]
    gone = await http.delete(f"/workspaces/{world['school']}/invites/{revoked['invite']['id']}")  # type: ignore[index]
    assert gone.status_code == 204
    expired = await _invite(http, world["school"], world["invitee"].email)  # type: ignore[attr-defined]
    await db.execute(
        update(SchoolInvite)
        .where(SchoolInvite.id == uuid.UUID(expired["invite"]["id"]))  # type: ignore[index]
        .values(expires_at=utc_now() - timedelta(minutes=1))
    )
    await db.commit()
    caller[0] = _actor(world["invitee"])  # type: ignore[arg-type]

    for invite, status in ((revoked, "revoked"), (expired, "expired")):
        response = await http.post(f"/invites/{_token(invite['link'])}/accept")
        assert (response.status_code, response.json()["detail"]) == (
            410,
            f"this invitation is {status}",
        )


@pytest.mark.asyncio
async def test_only_the_owner_invites_and_an_outsider_sees_nothing(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], sent: _Sent
) -> None:
    http, caller = client
    invited = await _invite(http, world["school"], world["invitee"].email)  # type: ignore[attr-defined]
    caller[0] = _actor(world["invitee"])  # type: ignore[arg-type]
    await http.post(f"/invites/{_token(invited['link'])}/accept")

    by_teacher = await http.post(
        f"/workspaces/{world['school']}/invites",
        json={"email": "x@example.org"},
        headers=APP_ORIGIN,
    )
    caller[0] = _actor(world["stranger"])  # type: ignore[arg-type]
    by_stranger = await http.get(f"/workspaces/{world['school']}")

    assert by_teacher.status_code == 403
    assert by_stranger.status_code == 404


@pytest.mark.asyncio
async def test_a_removed_teacher_reaches_none_of_the_workspaces_classes(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], sent: _Sent, db: AsyncSession
) -> None:
    http, caller = client
    invitee = world["invitee"]
    invited = await _invite(http, world["school"], invitee.email)  # type: ignore[attr-defined]
    caller[0] = _actor(invitee)  # type: ignore[arg-type]
    await http.post(f"/invites/{_token(invited['link'])}/accept")
    caller[0] = _actor(world["owner"])  # type: ignore[arg-type]
    await http.put(f"{world['teach']}/{invitee.id}")  # type: ignore[attr-defined]
    [class_workspace] = list(
        await db.scalars(
            select(TeacherWorkspace.id).where(TeacherWorkspace.teacher_id == invitee.id)  # type: ignore[attr-defined]
        )
    )

    removed = await http.delete(f"/workspaces/{world['school']}/members/{invitee.id}")  # type: ignore[attr-defined]
    owner_stays = await http.delete(f"/workspaces/{world['school']}/members/{world['owner'].id}")  # type: ignore[attr-defined]

    assert removed.status_code == 204
    assert owner_stays.status_code == 409
    assert not await user_owns_workspace(user_id=invitee.id, workspace_id=class_workspace, db=db)  # type: ignore[attr-defined]
    caller[0] = _actor(invitee)  # type: ignore[arg-type]
    assert (await http.get("/teaching/workspaces")).json() == []
    kept = await db.get(TeacherWorkspace, class_workspace)
    await db.refresh(kept)
    assert kept is not None and kept.assigned is False, "their history stays, unassigned"


@pytest.mark.asyncio
async def test_an_invitation_needs_the_app_and_one_open_invitation_per_email(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], sent: _Sent
) -> None:
    http, _ = client
    email = world["invitee"].email  # type: ignore[attr-defined]

    no_origin = await http.post(f"/workspaces/{world['school']}/invites", json={"email": email})
    await _invite(http, world["school"], email)
    again = await http.post(
        f"/workspaces/{world['school']}/invites", json={"email": email}, headers=APP_ORIGIN
    )
    not_an_email = await http.post(
        f"/workspaces/{world['school']}/invites", json={"email": "nobody"}, headers=APP_ORIGIN
    )

    assert no_origin.status_code == 400
    assert again.status_code == 409
    assert not_an_email.status_code == 422


@pytest.mark.asyncio
async def test_a_workspace_sends_only_so_many_invitations_a_day(
    client: tuple[AsyncClient, list[Actor]],
    world: dict[str, object],
    sent: _Sent,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    http, _ = client
    few = CONFIG.model_copy(
        update={"invites": CONFIG.invites.model_copy(update={"most_per_day": 2})}
    )
    monkeypatch.setattr(workspaces, "CONFIG", few)

    await _invite(http, world["school"], "one@example.org")
    await _invite(http, world["school"], "two@example.org")
    third = await http.post(
        f"/workspaces/{world['school']}/invites",
        json={"email": "three@example.org"},
        headers=APP_ORIGIN,
    )

    assert third.status_code == 429
    assert len(sent.emails) == 2


@pytest.mark.asyncio
async def test_an_invitation_taken_by_another_request_is_not_accepted_twice(
    client: tuple[AsyncClient, list[Actor]],
    world: dict[str, object],
    sent: _Sent,
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    http, caller = client
    invited = await _invite(http, world["school"], world["invitee"].email)  # type: ignore[attr-defined]
    caller[0] = _actor(world["invitee"])  # type: ignore[arg-type]
    first = await http.post(f"/invites/{_token(invited['link'])}/accept")
    later_read = SqlAlchemyWorkspaceStore.invite_by_token

    async def still_looks_open(
        self: SqlAlchemyWorkspaceStore, token_hash: str
    ) -> InviteRecord | None:
        found = await later_read(self, token_hash)
        return found and replace(found, accepted_at=None)

    monkeypatch.setattr(SqlAlchemyWorkspaceStore, "invite_by_token", still_looks_open)
    second = await http.post(f"/invites/{_token(invited['link'])}/accept")

    assert first.status_code == 200
    assert (second.status_code, second.json()["detail"]) == (
        410,
        "this invitation is no longer open",
    )


@pytest.mark.asyncio
async def test_a_person_who_must_change_their_password_uses_no_workspace(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object]
) -> None:
    http, caller = client
    caller[0] = replace(caller[0], password_change_required=True)

    response = await http.get("/workspaces")

    assert (response.status_code, response.json()["detail"]) == (403, "Change your password first.")
