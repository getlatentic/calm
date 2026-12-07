"""Change a staff member's role: the user row, then their permission grant to match.

Only staff roles change here. A rater or a student account is tied to its rater profile or
learner record, so it keeps its role; and nobody changes their own, so no one locks themselves
out of user management.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.application.onboarding import RoleGrants
from app.domains.users.application.role_rank import may_manage
from app.domains.users.models import User

STAFF_ROLES = ("teacher", "research_manager", "admin")


class RoleChangeError(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


@dataclass(frozen=True)
class RoleChange:
    user: User
    previous_role: str


async def change_role(
    db: AsyncSession,
    grants: RoleGrants,
    *,
    user_id: uuid.UUID,
    role: str,
    changed_by: uuid.UUID | None,
    manager_role: str,
) -> RoleChange:
    if role not in STAFF_ROLES:
        raise RoleChangeError(422, f"role must be one of {', '.join(STAFF_ROLES)}")
    if changed_by == user_id:
        raise RoleChangeError(409, "you cannot change your own role")
    user = await db.get(User, user_id)
    if user is None:
        raise RoleChangeError(404, "user not found")
    if user.role not in STAFF_ROLES:
        raise RoleChangeError(409, f"a {user.role} account keeps its role")
    if not (may_manage(manager_role, user.role) and may_manage(manager_role, role)):
        raise RoleChangeError(403, "you cannot give or take a role above your own")
    previous = user.role
    if previous == role:
        return RoleChange(user=user, previous_role=previous)
    user.role = role
    await db.commit()
    await grants.revoke(user_id=user.id, user_role=previous)
    await grants.grant(user_id=user.id, user_role=role)
    return RoleChange(user=user, previous_role=previous)
