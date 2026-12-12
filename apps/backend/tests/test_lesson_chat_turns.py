"""What a lesson chat turn nudges about, the plan version its snapshot names, and its count."""

from __future__ import annotations

import asyncio

import pytest
from calm.engine.live import LiveConversations
from mcp import Client
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content_engine.application.turn_follow_up import LIMITS, Reason
from app.domains.content_engine.infrastructure.lesson_chat_activity import chat_activity
from app.domains.content_engine.infrastructure.lesson_snapshot import lesson_snapshot
from app.shared.time import utc_now
from tests.chat_support import feed_over
from tests.content_engine_support import PLAN, seed_lesson
from tests.lesson_chat_support import (
    LESSON,
    PLAN_ID,
    lesson_executor,
    say_in,
    seed_period,
    start_chat,
)
from tests.test_lesson_chat import Step, _Agent, _make_without_saving

NUDGES = LIMITS[Reason.OPEN_DRAFT]

pytestmark = pytest.mark.asyncio


def _says(text: str) -> Step:
    async def step(_client: Client, _told: str) -> str:
        return text

    return step


async def test_a_draft_left_open_by_an_earlier_turn_is_not_nudged_about_again(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    first = _Agent(_make_without_saving, *[_says("Not saving.")] * NUDGES)
    feed, live = feed_over(db), LiveConversations()
    executor = lesson_executor(db, first, feed, live)
    chat = await start_chat(db, executor)
    await say_in(executor, db, chat, "Make worked examples.")
    assert len(first.messages) == 1 + NUDGES, "the turn's own draft is nudged about, then let go"

    first.then(_says("Nothing to change."))
    await say_in(executor, db, chat, "Thanks.")
    await live.close_all()

    assert len(first.messages) == 2 + NUDGES, "the draft the last turn left is not asked about"


async def test_the_snapshot_names_the_approved_plan_version_over_a_newer_draft(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    db.add(
        PlanVersion(
            version_id="LPV-NEWER-DRAFT",
            plan_id=PLAN_ID,
            source_type="experiment_manual",
            session_plan={},
            status=PlanVersionStatus.DRAFT,
            created_at=utc_now(),
        )
    )
    await db.flush()

    lesson = await lesson_snapshot(db, SqlAlchemyContentRecords(), LESSON)

    assert lesson is not None
    assert (lesson.facts["plan_version_id"], lesson.facts["plan_approved"]) == (PLAN, True)


async def test_the_snapshot_names_the_draft_when_the_plan_has_no_approved_version(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    version = await db.scalar(select(PlanVersion).where(PlanVersion.version_id == PLAN))
    assert version is not None
    version.status = PlanVersionStatus.DRAFT
    version.approved_at = None
    await db.flush()

    lesson = await lesson_snapshot(db, SqlAlchemyContentRecords(), LESSON)

    assert lesson is not None
    assert (lesson.facts["plan_version_id"], lesson.facts["plan_approved"]) == (PLAN, False)


async def test_a_chat_is_counted_for_the_plan_versions_it_made(db: AsyncSession) -> None:
    await seed_lesson(db)
    await seed_period(db)
    version = await db.scalar(select(PlanVersion).where(PlanVersion.version_id == PLAN))
    assert version is not None
    version.run_metadata = {"made_in": "RVT-plan"}
    await db.flush()

    made = await chat_activity(db, ["RVT-plan", "RVT-other"], plan_id=PLAN_ID)
    without_plan = await chat_activity(db, ["RVT-plan"])

    assert made["RVT-plan"].materials == (PLAN_ID,) and made["RVT-other"].materials == ()
    assert without_plan["RVT-plan"].materials == ()


async def test_a_turn_ending_as_the_app_stops_stands_and_sends_no_follow_up(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    feed, live = feed_over(db), LiveConversations()
    closing: list[asyncio.Task[None]] = []

    async def make_then_stop(client: Client, told: str) -> str:
        said = await _make_without_saving(client, told)
        closing.append(asyncio.create_task(live.close_all(grace_seconds=5)))
        await asyncio.sleep(0)
        return said

    agent = _Agent(make_then_stop)
    executor = lesson_executor(db, agent, feed, live)
    chat = await start_chat(db, executor)
    await say_in(executor, db, chat, "Make worked examples.")
    await closing[0]

    events = await feed.since(chat.chat_id, 0)
    assert len(agent.messages) == 1, "no follow-up is sent once the app is stopping"
    assert [e.kind for e in events if e.kind in ("turn_done", "turn_failed")] == ["turn_done"]


async def test_a_follow_up_found_as_the_app_starts_stopping_is_not_sent(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    feed, live = feed_over(db), LiveConversations()
    agent = _Agent(_make_without_saving)
    executor = lesson_executor(db, agent, feed, live)
    chat = await start_chat(db, executor)
    closing: list[asyncio.Task[None]] = []
    find_follow_up = executor._follow_up

    async def stop_while_finding(turn: object) -> object:
        found = await find_follow_up(turn)  # type: ignore[arg-type]
        closing.append(asyncio.create_task(live.close_all(grace_seconds=5)))
        await asyncio.sleep(0)
        return found

    monkeypatch.setattr(executor, "_follow_up", stop_while_finding)
    await say_in(executor, db, chat, "Make worked examples.")
    await closing[0]

    events = await feed.since(chat.chat_id, 0)
    assert len(agent.messages) == 1
    assert [e.kind for e in events if e.kind in ("turn_done", "turn_failed")] == ["turn_done"]
