"""The self-study job: writing one guest's note."""

from __future__ import annotations

from app.domains.self_study.infrastructure.wiring import build_write_note


async def write_note(session_id: str) -> None:
    await build_write_note()(session_id)
