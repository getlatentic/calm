"""A logged OpenCode step becomes the chat events the step sent while it ran."""

from __future__ import annotations

from app.domains.content_engine.infrastructure.harness.opencode_replay import chat_events


def _tool(name: str, status: str, **state: object) -> dict[str, object]:
    return {"id": f"p-{name}", "type": "tool", "tool": name, "state": {"status": status, **state}}


def test_a_step_is_its_text_then_each_finished_tool_in_the_order_logged() -> None:
    parts = [
        {"id": "s", "type": "step-start"},
        {"id": "t", "type": "text", "text": "  Reading the lesson.  "},
        _tool("engine_read_draft", "completed", output='{"missing": ["a", "b"]}'),
        {"id": "f", "type": "step-finish"},
    ]

    events = chat_events(parts)

    assert [(e.kind, e.data.get("tool") or e.data.get("text")) for e in events] == [
        ("agent_text", "Reading the lesson."),
        ("working_on", "read_draft"),
        ("tool", "read_draft"),
    ]
    assert events[2].data["observed"] == "2 parts still to write"


def test_a_refused_call_is_a_failed_tool_with_the_reason() -> None:
    refused = _tool(
        "engine_add_part",
        "error",
        input={"unit_id": "u1"},
        error="Error executing tool add_part: the part does not match its schema",
    )

    [_, tool] = chat_events([refused])

    assert tool.data["status"] == "error"
    assert tool.data["unit_id"] == "u1"
    assert tool.data["observed"] == "the part does not match its schema"


def test_a_tool_that_never_finished_and_a_missing_step_show_nothing() -> None:
    assert chat_events([_tool("engine_add_part", "running")]) == []
    assert chat_events(None) == []


def test_reasoning_is_thinking() -> None:
    [event] = chat_events([{"id": "r", "type": "reasoning", "text": "Check the units first."}])

    assert (event.kind, event.data["text"]) == ("thinking", "Check the units first.")
