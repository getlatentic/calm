"""A request to replay is written from a recording, by the draft's own tools, with no model."""

from __future__ import annotations

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content_engine.infrastructure.engine import Engine, EngineRefusedError, Request
from app.domains.content_engine.infrastructure.replay_writer import Recording, ReplayWriter
from app.domains.content_engine.infrastructure.tap import AgentChatEvent, TapGroup, tapping
from tests.content_engine_support import PLAN, TYPE, part, seed_lesson, server_over

pytestmark = pytest.mark.asyncio


class _Recordings:
    def __init__(self, recording: Recording | None) -> None:
        self._recording = recording
        self.asked: list[tuple[str, list[str], str | None]] = []

    async def find(
        self, type_slug: str, unit_ids: list[str], student_id: str | None
    ) -> Recording | None:
        self.asked.append((type_slug, unit_ids, student_id))
        return self._recording


class _Hears:
    def __init__(self) -> None:
        self.events: list[AgentChatEvent] = []

    async def emit(self, event: AgentChatEvent) -> None:
        self.events.append(event)


class _NoModel:
    """The writer a live request would use; a replay never reaches it."""

    async def write(self, client, draft, lesson, *, feedback):  # type: ignore[no-untyped-def]
        raise AssertionError("a model was called")


RECORDED = Recording(
    parts={"s1": part("A"), "s2": part("B")},
    events=[
        AgentChatEvent("agent_text", {"text": "Writing the first part."}),
        AgentChatEvent("tool", {"name": "add_part"}),
    ],
)


async def test_a_replayed_request_saves_the_recorded_parts_and_tells_the_chat(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    recordings = _Recordings(RECORDED)
    engine = Engine(
        lambda: server_over(db),
        lambda: _NoModel(),
        replayer=lambda: ReplayWriter(recordings, pace=0),
    )
    hears = _Hears()

    with tapping(TapGroup((hears,))):
        built = await engine.build(Request(type=TYPE, plan_version_id=PLAN, replay=True))

    assert recordings.asked == [(TYPE, ["s1", "s2"], None)]
    record = await SqlAlchemyContentRecords().get(db, built.saved_as)
    assert record is not None
    assert [s["part"]["title"] for s in record.manifest["sections"]] == ["A", "B"]
    assert [event.kind for event in hears.events] == ["agent_text", "tool"]
    assert built.summary == "Played back a recorded run."


async def test_a_request_that_does_not_ask_to_replay_uses_the_live_writer(db: AsyncSession) -> None:
    await seed_lesson(db)
    engine = Engine(
        lambda: server_over(db),
        lambda: _NoModel(),
        replayer=lambda: ReplayWriter(_Recordings(RECORDED), pace=0),
    )

    with pytest.raises(Exception) as raised:
        await engine.build(Request(type=TYPE, plan_version_id=PLAN))

    assert "a model was called" in "".join(_texts(raised.value))


async def test_replaying_with_no_recording_says_so(db: AsyncSession) -> None:
    await seed_lesson(db)
    engine = Engine(
        lambda: server_over(db),
        lambda: _NoModel(),
        replayer=lambda: ReplayWriter(_Recordings(None), pace=0),
    )

    with pytest.raises(EngineRefusedError, match="no recorded run"):
        await engine.build(Request(type=TYPE, plan_version_id=PLAN, replay=True))


def _texts(error: BaseException) -> list[str]:
    inner = getattr(error, "exceptions", None)
    return [text for each in inner for text in _texts(each)] if inner else [str(error)]
