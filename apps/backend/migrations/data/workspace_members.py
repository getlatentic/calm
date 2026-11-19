"""Make every teacher with a class in a workspace a member of it, derived from current rows.

A teacher's personal workspace, whose code is ``T-`` and the first 16 hex digits of their user
id, is theirs to own; every other membership is a teacher's. Idempotent: an existing membership
is left as it is, so running it again adds nothing.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

import sqlalchemy as sa

from app.domains.teaching.domain import OWN_SCHOOL_CODE_PREFIX
from app.shared.time import utc_now

_TEACHERS_OF_SCHOOLS = sa.text(
    """
    SELECT DISTINCT c.school_id, tw.teacher_id, s.code
    FROM teacher_workspaces tw
    JOIN term_class_subjects tcs ON tcs.id = tw.term_class_subject_id
    JOIN classes c ON c.id = tcs.class_id
    JOIN schools s ON s.id = c.school_id
    WHERE NOT EXISTS (
        SELECT 1 FROM school_members m
        WHERE m.school_id = c.school_id AND m.user_id = tw.teacher_id
    )
    """
)


@dataclass(frozen=True)
class MembersAdded:
    owners: int
    teachers: int


def _hex(value: object) -> str:
    return uuid.UUID(str(value)).hex


def add_workspace_members(conn: sa.Connection) -> MembersAdded:
    owners = teachers = 0
    for school_id, teacher_id, code in conn.execute(_TEACHERS_OF_SCHOOLS).all():
        owns = code == f"{OWN_SCHOOL_CODE_PREFIX}{_hex(teacher_id)[:16]}"
        conn.execute(
            sa.text(
                "INSERT INTO school_members (id, school_id, user_id, role, created_at) "
                "VALUES (:id, :school, :user, :role, :at)"
            ),
            {
                "id": uuid.uuid4().hex,
                "school": _hex(school_id),
                "user": _hex(teacher_id),
                "role": "owner" if owns else "teacher",
                "at": utc_now(),
            },
        )
        owners, teachers = (owners + 1, teachers) if owns else (owners, teachers + 1)
    return MembersAdded(owners, teachers)
