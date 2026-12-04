"""The policy seed writes what each role holds and removes what no role holds any more."""

from __future__ import annotations

import pytest
import pytest_asyncio
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from migrations.data.casbin_policy_seed import seed_casbin_policies

pytestmark = pytest.mark.asyncio


@pytest_asyncio.fixture(autouse=True)
async def _policy_table(db: AsyncSession) -> None:
    """The adapter's table, as a temporary one: creating it does not commit the test's work."""
    await db.execute(
        text(
            "CREATE TEMPORARY TABLE casbin_rule ("
            "id INT AUTO_INCREMENT PRIMARY KEY, ptype VARCHAR(255), v0 VARCHAR(255), "
            "v1 VARCHAR(255), v2 VARCHAR(255), v3 VARCHAR(255), v4 VARCHAR(255), "
            "v5 VARCHAR(255))"
        )
    )


async def _admin_rows(db: AsyncSession) -> set[tuple[str, str]]:
    rows = await db.execute(
        text("SELECT v1, v2 FROM casbin_rule WHERE ptype = 'p' AND v0 = 'admin'")
    )
    return {(obj, act) for obj, act in rows}


async def test_the_seed_removes_the_admin_wildcard_an_earlier_seed_wrote(db: AsyncSession) -> None:
    await db.execute(
        text(
            "INSERT INTO casbin_rule (ptype, v0, v1, v2, v3) "
            "VALUES ('p', 'admin', '*', '*', 'allow')"
        )
    )

    report = await (await db.connection()).run_sync(seed_casbin_policies)

    admin = await _admin_rows(db)
    assert ("*", "*") not in admin
    assert ("ops:*", "manage") in admin and ("lesson_plan:*", "author_plan") in admin
    assert report.capabilities_removed == 1


async def test_running_the_seed_again_changes_nothing(db: AsyncSession) -> None:
    await (await db.connection()).run_sync(seed_casbin_policies)

    again = await (await db.connection()).run_sync(seed_casbin_policies)

    assert (again.capabilities_added, again.capabilities_removed) == (0, 0)
