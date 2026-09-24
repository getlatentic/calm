"""Seed revision 1 of every kind's specification from ``specifications/seed.json``.

Idempotent: a (kind, revision) already stored is left as it is, so a revision a teacher or
researcher added later is never overwritten and re-running adds only what is missing.
"""

from __future__ import annotations

import uuid

import sqlalchemy as sa

from app.domains.artefacts.specifications.seed import seed_specifications

_TABLE = sa.table(
    "material_specifications",
    sa.column("id", sa.Uuid),
    sa.column("kind"),
    sa.column("revision"),
    sa.column("material"),
    sa.column("audience"),
    sa.column("levels", sa.JSON),
    sa.column("structure", sa.JSON),
    sa.column("requirements", sa.JSON),
    sa.column("adaptable", sa.JSON),
    sa.column("created_by"),
)


def seed_material_specifications(conn: sa.Connection) -> int:
    """Insert every seed revision not already stored. Returns how many were added."""
    stored = {
        (kind, revision)
        for kind, revision in conn.execute(sa.select(_TABLE.c.kind, _TABLE.c.revision)).all()
    }
    registry = seed_specifications()
    added = 0
    for kind in registry.kinds():
        record = registry.specification(kind).to_record()
        if (record["kind"], record["revision"]) in stored:
            continue
        conn.execute(_TABLE.insert().values(id=uuid.uuid4(), created_by="seed", **record))
        added += 1
    return added
