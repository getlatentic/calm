"""Name each personal workspace '<teacher>'s classes', without part of their id.

    uv run python -m scripts.seed_personal_workspace_names

Idempotent; the deploy runs it every time, after the migrations.
"""

from __future__ import annotations

import sys

from app.db.session import sync_engine
from migrations.data.personal_workspace_names import rename_personal_workspaces


def main() -> int:
    with sync_engine.begin() as conn:
        renamed = rename_personal_workspaces(conn)
    print(f"personal workspaces renamed = {renamed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
