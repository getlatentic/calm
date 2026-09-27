"""Seed revision 1 of every kind's specification.

Invocation::

    uv run python -m scripts.seed_content_specifications

Idempotent: adds only the (kind, revision) rows not already stored.
"""

from __future__ import annotations

import sys

from app.db.session import sync_engine
from migrations.data.content_specification_seed import seed_content_specifications


def main() -> int:
    with sync_engine.begin() as conn:
        added = seed_content_specifications(conn)
    print(f"content specification seed complete: added = {added}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
