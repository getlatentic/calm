"""Make every teacher with a class in a workspace a member of it.

    uv run python -m scripts.seeds.seed_workspace_members

Idempotent; the deploy runs it every time, after the migrations.
"""

from __future__ import annotations

import sys

from app.db.session import sync_engine
from migrations.data.workspace_members import add_workspace_members


def main() -> int:
    with sync_engine.begin() as conn:
        added = add_workspace_members(conn)
    print(f"workspace members added: owners = {added.owners}, teachers = {added.teachers}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
