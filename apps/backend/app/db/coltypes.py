"""Dialect-agnostic column types (Postgres + MySQL).

Models import ``UUID`` and ``JSONB`` from here instead of
``sqlalchemy.dialects.postgresql`` so the identical schema builds on either
engine — usage at the call sites is unchanged:

* ``UUID`` is SQLAlchemy's generic ``Uuid``: a native ``uuid`` column on
  Postgres, ``CHAR(32)`` on MySQL. Call sites keep ``UUID(as_uuid=True)``.
* ``JSONB`` maps to Postgres ``JSONB`` (binary, indexable) and to MySQL's
  ``JSON``. It is a single shared type instance — SQLAlchemy types are stateless
  and safe to share across columns — so call sites keep ``mapped_column(JSONB)``.
"""

from __future__ import annotations

from sqlalchemy import JSON, Uuid
from sqlalchemy.dialects.postgresql import JSONB as _PG_JSONB

# Generic UUID class. Native ``uuid`` on Postgres, ``CHAR(32)`` on MySQL.
UUID = Uuid

# JSONB on Postgres, plain JSON elsewhere (e.g. MySQL). Shared instance.
JSONB = JSON().with_variant(_PG_JSONB(), "postgresql")
