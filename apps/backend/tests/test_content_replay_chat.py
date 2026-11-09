"""A content item's replay as the chat that made it."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.domains.content.application.replay_chat import replay_chat
from app.domains.content.application.replay_timeline import ReplayStep
from app.domains.content_engine.infrastructure.draft_runs import DraftRun

START = datetime(2026, 11, 1, 9, 0, tzinfo=timezone.utc)
RUN = DraftRun("D1", START, START + timedelta(minutes=4), calls=1, seconds=10.0)
CALL = [{"id": "t", "type": "text", "text": "Writing slide one."}]


def _kinds(steps: list[ReplayStep], parts: dict[str, list[object]]) -> list[str]:
    return [event.kind for event in replay_chat(steps, parts)]


def test_a_writing_is_working_then_its_events_then_done() -> None:
    steps = [ReplayStep("written", START, "", RUN)]

    assert _kinds(steps, {"D1": [CALL]}) == ["status", "agent_text", "turn_done"]


def test_feedback_is_the_teachers_message_and_the_revision_carries_its_summary() -> None:
    steps = [
        ReplayStep("written", START, "", RUN),
        ReplayStep("feedback", START, "Shorten the notes"),
        ReplayStep("revised", START, "Two slides changed", RUN),
    ]

    events = replay_chat(steps, {"D1": [CALL]})

    assert events[3].kind == "user_message" and events[3].data == {"text": "Shorten the notes"}
    assert events[-1].data == {"summary": "Two slides changed", "changed": True}


def test_an_approval_is_not_a_chat_event() -> None:
    assert _kinds([ReplayStep("approved", START, "Version 1 approved")], {}) == []


def test_a_run_with_no_logged_calls_says_so() -> None:
    [event] = replay_chat([ReplayStep("written", START, "", RUN)], {"D1": []})

    assert event.kind == "turn_done"
    assert "before its model calls were logged" in str(event.data["summary"])
