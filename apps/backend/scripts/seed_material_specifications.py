"""Seed revision 1 of every kind's specification.

Invocation::

    uv run python -m scripts.seed_material_specifications

Idempotent: adds only the (kind, revision) rows not already stored.
"""

from __future__ import annotations

import sys

from app.db.session import sync_engine
from data_migrations.material_specification_seed import seed_material_specifications


def main() -> int:
    with sync_engine.begin() as conn:
        added = seed_material_specifications(conn)
    print(f"material specification seed complete: added = {added}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
