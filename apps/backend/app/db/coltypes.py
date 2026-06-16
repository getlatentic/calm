"""The app's standard column types.

Models import ``UUID`` and ``JSON`` from here for a single, consistent source.

* ``UUID`` is SQLAlchemy's generic ``Uuid`` (stored as ``CHAR(32)``). Call sites
  use ``UUID(as_uuid=True)``.
* ``JSON`` is SQLAlchemy's generic ``JSON`` (MySQL ``JSON``). Call sites use
  ``mapped_column(JSON)``.
"""

from __future__ import annotations

from sqlalchemy import JSON, Uuid

UUID = Uuid

__all__ = ["JSON", "UUID"]
