"""Mark each personal workspace as one, and name it '<teacher>'s classes'.

A personal workspace's code is ``T-`` and 16 lowercase hex digits of its teacher's id; the code
of a real school is made of capitals, digits and dashes, so no real school matches. School names
had to be unique, so its name once ended with that part too:
"<teacher>'s classes (<8 hex>)". Idempotent.
"""

from __future__ import annotations

import re

import sqlalchemy as sa

from app.domains.teaching.domain import OWN_SCHOOL_CODE_PREFIX

_ID_ENDING = re.compile(r" \([0-9a-f]{8}\)$")
_PERSONAL_CODE = f"^{re.escape(OWN_SCHOOL_CODE_PREFIX)}[0-9a-f]{{16}}$"


def mark_personal_workspaces(conn: sa.Connection) -> int:
    """Set ``kind`` on every personal workspace not marked yet; answers how many were marked."""
    result = conn.execute(
        sa.text(
            "UPDATE schools SET kind = 'personal' "
            "WHERE code COLLATE utf8mb4_bin REGEXP :pattern AND kind <> 'personal'"
        ),
        {"pattern": _PERSONAL_CODE},
    )
    return result.rowcount


def rename_personal_workspaces(conn: sa.Connection) -> int:
    """Drop the id ending from every personal workspace's name; answers how many were renamed."""
    rows = conn.execute(sa.text("SELECT id, name FROM schools WHERE kind = 'personal'")).all()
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
