"""Name each personal workspace '<teacher>'s classes', without the part of their id it once carried.

School names had to be unique, so a personal workspace was named "<teacher>'s classes (<8 hex>)".
Idempotent: a name without that ending is left as it is.
"""

from __future__ import annotations

import re

import sqlalchemy as sa

from app.domains.teaching.domain import OWN_SCHOOL_CODE_PREFIX

_ID_ENDING = re.compile(r" \([0-9a-f]{8}\)$")


def rename_personal_workspaces(conn: sa.Connection) -> int:
    """Drop the id ending from every personal workspace's name; answers how many were renamed."""
    rows = conn.execute(
        sa.text("SELECT id, name FROM schools WHERE code LIKE :prefix"),
        {"prefix": f"{OWN_SCHOOL_CODE_PREFIX}%"},
    ).all()
    renamed = 0
    for school_id, name in rows:
        clean = _ID_ENDING.sub("", name)
        if clean != name:
            conn.execute(
                sa.text("UPDATE schools SET name = :name WHERE id = :id"),
                {"name": clean, "id": school_id},
            )
            renamed += 1
    return renamed
