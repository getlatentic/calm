"""Mark each personal workspace as one, and name it '<teacher>'s classes'.

    uv run python -m scripts.seeds.seed_personal_workspaces

Idempotent; the deploy runs it every time, after the migrations.
"""

from __future__ import annotations

import sys

from app.db.session import sync_engine
from migrations.data.personal_workspaces import (
    mark_personal_workspaces,
    rename_personal_workspaces,
)


def main() -> int:
    with sync_engine.begin() as conn:
        marked = mark_personal_workspaces(conn)
        renamed = rename_personal_workspaces(conn)
    print(f"personal workspaces marked = {marked}, renamed = {renamed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
