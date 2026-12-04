"""OpenCode 2's session events become the 1.x events the step log and the chat read."""

from __future__ import annotations

from calm.json_types import JsonObject

from app.domains.content_engine.infrastructure.harness.opencode_session import Steps
from app.domains.content_engine.infrastructure.harness.opencode_v2_events import Translator

SESSION = "ses_1"
STEP = "msg_1"


def _event(kind: str, created: int = 1, **data: object) -> JsonObject:
    return {"type": kind, "created": created, "data": {"sessionID": SESSION, **data}}


def _step(kind: str, **data: object) -> JsonObject:
    return _event(kind, assistantMessageID=STEP, **data)


def _run(events: list[JsonObject]) -> tuple[Translator, Steps, list[bool]]:
    translator, steps, idle = Translator(SESSION), Steps(SESSION), []
    for event in events:
        idle += [steps.take(translated) for translated in translator.take(event)]
    return translator, steps, idle


def test_a_step_with_text_is_one_message_with_its_tokens_and_text() -> None:
    tokens = {"input": 12, "output": 3, "reasoning": 0, "cache": {"read": 0, "write": 0}}
    _, steps, idle = _run(
        [
            _event("session.execution.started"),
            _event("session.step.started", assistantMessageID=STEP, started=5),
            _step("session.text.started", ordinal=0),
            _step("session.text.delta", ordinal=0, delta="hel"),
            _step("session.text.ended", created=9, ordinal=0, text="hello"),
            _step("session.step.ended", created=10, finish="stop", tokens=tokens),
            _event("session.execution.succeeded"),
        ]
    )

    [step] = steps.each()
    assert step["info"]["finish"] == "stop" and step["info"]["tokens"] == tokens
    assert step["info"]["time"] == {"created": 5, "completed": 10}
    assert [p["text"] for p in step["parts"] if p["type"] == "text"] == ["hello"]
    assert idle[-1] is True and not any(idle[:-1])


def test_a_tool_call_carries_its_name_input_and_result() -> None:
    _, steps, _ = _run(
        [
            _event("session.step.started", assistantMessageID=STEP, started=1),
            _step("session.tool.input.started", id="call-1", name="engine_add_part"),
            _step("session.tool.called", id="call-1", input={"unit_id": "u1"}),
            _step(
                "session.tool.success",
                id="call-1",
                content=[{"type": "text", "text": '{"missing": []}'}],
            ),
        ]
    )

    [tool] = [p for p in steps.each()[0]["parts"] if p["type"] == "tool"]
    assert tool["tool"] == "engine_add_part"
    assert tool["state"] == {
        "input": {"unit_id": "u1"},
        "status": "completed",
        "output": '{"missing": []}',
    }


def test_a_refused_tool_call_carries_the_refusal() -> None:
    _, steps, _ = _run(
        [
            _event("session.step.started", assistantMessageID=STEP, started=1),
            _step("session.tool.input.started", id="call-1", name="verdict"),
            _step("session.tool.called", id="call-1", input={}),
            _step("session.tool.failed", id="call-1", error={"type": "x", "message": "no why"}),
        ]
    )

    [tool] = [p for p in steps.each()[0]["parts"] if p["type"] == "tool"]
    assert tool["state"]["status"] == "error" and tool["state"]["error"] == "no why"


def test_a_failed_run_keeps_the_message_of_its_error() -> None:
    translator, _, idle = _run(
        [_event("session.execution.failed", error={"type": "api", "message": "rate limited"})]
    )

    assert translator.failure == "rate limited" and idle == [True]


def test_another_sessions_events_are_left_out() -> None:
    translator = Translator(SESSION)

    other = {"type": "session.execution.succeeded", "data": {"sessionID": "ses_2"}}

    assert translator.take(other) == []


def _answer_call() -> list[JsonObject]:
    given = {"errors": ["wrong"]}
    return [
        _event("session.step.started", assistantMessageID=STEP, started=1),
        _step("session.tool.input.started", id="t1", name="StructuredOutput"),
        _step("session.tool.called", id="t1", input=given),
        _step("session.tool.progress", id="t1"),
    ]


def test_the_answer_tool_reporting_progress_is_the_answer() -> None:
    translator, steps, _ = _run(_answer_call())

    [step] = steps.each()
    [tool] = [p for p in step["parts"] if p["type"] == "tool"]
    assert translator.answered
    assert tool["state"]["status"] == "completed"
    assert tool["state"]["input"] == {"errors": ["wrong"]}


def test_the_answer_tool_ending_after_its_answer_does_not_undo_it() -> None:
    _, steps, _ = _run(
        [*_answer_call(), _step("session.tool.failed", id="t1", error={"message": "interrupted"})]
    )

    [step] = steps.each()
    [tool] = [p for p in step["parts"] if p["type"] == "tool"]
    assert tool["state"]["status"] == "completed"


def test_a_tool_event_with_no_start_is_taken_without_failing_the_run() -> None:
    _, steps, _ = _run(
        [
            _event("session.step.started", assistantMessageID=STEP, started=1),
            _step("session.tool.called", id="late", input={"a": 1}),
            _step("session.tool.success", id="late", content=[{"text": "ok"}]),
        ]
    )

    [step] = steps.each()
    [tool] = [p for p in step["parts"] if p["type"] == "tool"]
    assert tool["state"]["status"] == "completed" and tool["state"]["output"] == "ok"


def test_a_failed_step_records_its_error_on_the_message() -> None:
    _, steps, _ = _run(
        [
            _event("session.step.started", assistantMessageID=STEP, started=1),
            _step("session.step.failed", error={"message": "rate limited"}),
        ]
    )

    [step] = steps.each()
    assert step["info"]["error"] == "rate limited" and step["info"]["finish"] == "error"
