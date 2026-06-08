"""Actor identity + the teacher/manager gate used to attribute plan approval."""

from __future__ import annotations

import pytest
from fastapi import HTTPException

from app.shared.auth import Actor, require_teacher_or_manager


def test_display_name_prefers_full_name_then_email_then_code() -> None:
    assert (
        Actor(role="teacher", auth_id="code|ab", full_name="Aunty Blessing", email="a@b.com")
        .display_name
        == "Aunty Blessing"
    )
    assert Actor(role="teacher", auth_id="code|ab", email="a@b.com").display_name == "a@b.com"
    assert Actor(role="teacher", auth_id="code|aunty-blessing").display_name == "aunty-blessing"


@pytest.mark.asyncio
@pytest.mark.parametrize("role", ["teacher", "research_manager"])
async def test_gate_allows_teacher_and_manager(role: str) -> None:
    actor = Actor(role=role, auth_id="code|x")
    assert await require_teacher_or_manager(actor) is actor


@pytest.mark.asyncio
async def test_gate_rejects_anonymous() -> None:
    with pytest.raises(HTTPException) as exc:
        await require_teacher_or_manager(Actor(role="anonymous", auth_id="anonymous"))
    assert exc.value.status_code == 403
