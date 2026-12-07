"""Changing a staff member's role moves their permission grant with it, and nothing else."""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.application.role_change import RoleChangeError, change_role
from app.domains.users.models import User


class Grants:
    def __init__(self) -> None:
        self.calls: list[tuple[str, uuid.UUID, str]] = []

    async def grant(self, *, user_id: uuid.UUID, user_role: str) -> None:
        self.calls.append(("grant", user_id, user_role))

    async def revoke(self, *, user_id: uuid.UUID, user_role: str) -> None:
        self.calls.append(("revoke", user_id, user_role))


async def _user(db: AsyncSession, role: str, name: str) -> User:
    user = User(auth_id=f"google|{name}", email=f"{name}@example.org", full_name=name, role=role)
    db.add(user)
    await db.commit()
    return user


@pytest.mark.asyncio
async def test_a_teacher_made_research_manager_swaps_one_grant_for_the_other(
    db: AsyncSession,
) -> None:
    researcher = await _user(db, "research_manager", "researcher")
    teacher = await _user(db, "teacher", "ada")
    grants = Grants()

    changed = await change_role(
        db,
        grants,
        user_id=teacher.id,
        role="research_manager",
        changed_by=researcher.id,
        manager_role="research_manager",
    )

    assert (changed.previous_role, changed.user.role) == ("teacher", "research_manager")
    assert (await db.get(User, teacher.id)).role == "research_manager"
    assert grants.calls == [
        ("revoke", teacher.id, "teacher"),
        ("grant", teacher.id, "research_manager"),
    ]


@pytest.mark.asyncio
async def test_the_same_role_again_changes_nothing(db: AsyncSession) -> None:
    admin = await _user(db, "admin", "admin")
    teacher = await _user(db, "teacher", "ada")
    grants = Grants()

    await change_role(
        db, grants, user_id=teacher.id, role="teacher", changed_by=admin.id, manager_role="admin"
    )

    assert grants.calls == []


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("target_role", "new_role", "self_change", "status"),
    [
        ("teacher", "rater", False, 422),
        ("rater", "teacher", False, 409),
        ("student", "admin", False, 409),
        ("admin", "teacher", True, 409),
    ],
    ids=["to-a-non-staff-role", "a-rater", "a-student", "your-own"],
)
async def test_a_change_outside_the_staff_roles_or_to_yourself_is_refused(
    db: AsyncSession, target_role: str, new_role: str, self_change: bool, status: int
) -> None:
    admin = await _user(db, "admin", "admin")
    target = admin if self_change else await _user(db, target_role, "someone")
    grants = Grants()

    with pytest.raises(RoleChangeError) as refused:
        await change_role(
            db,
            grants,
            user_id=target.id,
            role=new_role,
            changed_by=admin.id,
            manager_role="admin",
        )

    assert refused.value.status_code == status
    assert (await db.get(User, target.id)).role == target_role
    assert grants.calls == []


@pytest.mark.asyncio
async def test_an_unknown_user_is_not_found(db: AsyncSession) -> None:
    with pytest.raises(RoleChangeError) as refused:
        await change_role(
            db,
            Grants(),
            user_id=uuid.uuid4(),
            role="teacher",
            changed_by=uuid.uuid4(),
            manager_role="admin",
        )

    assert refused.value.status_code == 404


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("target_role", "new_role"),
    [("teacher", "research_manager"), ("research_manager", "teacher")],
    ids=["promote-to-researcher", "demote-a-researcher"],
)
async def test_an_admin_cannot_give_or_take_the_researcher_role(
    db: AsyncSession, target_role: str, new_role: str
) -> None:
    admin = await _user(db, "admin", "admin")
    target = await _user(db, target_role, "someone")
    grants = Grants()

    with pytest.raises(RoleChangeError) as refused:
        await change_role(
            db,
            grants,
            user_id=target.id,
            role=new_role,
            changed_by=admin.id,
            manager_role="admin",
        )

    assert refused.value.status_code == 403
    assert (await db.get(User, target.id)).role == target_role
    assert grants.calls == []
