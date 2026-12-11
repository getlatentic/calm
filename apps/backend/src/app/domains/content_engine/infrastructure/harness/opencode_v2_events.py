"""OpenCode 2's session events, as the events of OpenCode 1 that the step log and the chat read.

OpenCode 1 reports a message and each of its parts as they change. OpenCode 2 reports what
happens in a step: text and reasoning start, grow and end, and a tool's input starts, is
called, and succeeds or fails. The step log (``Steps``) and the chat (``Feed``) read the first
shape, so each 2.x event is turned into the 1.x events that say the same thing, and both work
on either release.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field

from calm.json_types import JsonObject, JsonValue

from app.domains.content_engine.infrastructure.harness.opencode_session import ANSWER_TOOL

_Handler = Callable[[JsonObject, JsonObject], list[JsonObject]]


def _object(value: object) -> JsonObject:
    return {str(key): item for key, item in value.items()} if isinstance(value, dict) else {}


def _text_of(content: object) -> str:
    """The text a tool returned: its text items, joined."""
    items = content if isinstance(content, list) else []
    texts = (str(item["text"]) for item in items if isinstance(item, dict) and "text" in item)
    return "\n".join(texts)


@dataclass
class Translator:
    """Turns the events of one session into 1.x events, keeping what a later event needs."""

    session_id: str
    #: Why the run failed, when it did: the message of the error that ended it.
    failure: str | None = None
    #: Whether the agent has given its structured answer, which ends its run.
    answered: bool = False
    #: Whether this run has started: a success or interrupt before then ends an earlier run.
    started: bool = False
    _messages: dict[str, JsonObject] = field(default_factory=dict)
    _tools: dict[str, JsonObject] = field(default_factory=dict)
    _handlers: dict[str, _Handler] = field(init=False)

    def __post_init__(self) -> None:
        """Name the handler of each kind of event."""
        self._handlers = {
            "session.execution.started": self._busy,
            "session.execution.succeeded": self._idle,
            "session.execution.interrupted": self._idle,
            "session.execution.failed": self._failed,
            "session.step.started": self._step_started,
            "session.step.ended": self._step_ended,
            "session.step.failed": self._step_failed,
            "session.text.started": lambda data, _: self._part_started(data, "text"),
            "session.text.delta": lambda data, _: self._delta(data, "text"),
            "session.text.ended": lambda data, event: self._part_ended(data, event, "text"),
            "session.reasoning.started": lambda data, _: self._part_started(data, "reasoning"),
            "session.reasoning.delta": lambda data, _: self._delta(data, "reasoning"),
            "session.reasoning.ended": lambda data, event: self._part_ended(
                data, event, "reasoning"
            ),
            "session.tool.input.started": self._tool_started,
            "session.tool.called": self._tool_called,
            "session.tool.progress": self._tool_progress,
            "session.tool.success": self._tool_succeeded,
            "session.tool.failed": self._tool_failed,
        }

    def take(self, event: JsonObject) -> list[JsonObject]:
        """The 1.x events that say what ``event`` says of this session; none for any other."""
        data = _object(event.get("data"))
        handler = self._handlers.get(str(event.get("type")))
        if handler is None or data.get("sessionID") != self.session_id:
            return []
        return handler(data, event)

    def _event(self, kind: str, **properties: JsonValue) -> JsonObject:
        return {"type": kind, "properties": {"sessionID": self.session_id, **properties}}

    def _status(self, kind: str) -> JsonObject:
        return self._event("session.status", status={"type": kind})

    def _busy(self, _data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        self.started = True
        return [self._status("busy")]

    def _idle(self, _data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        return [self._status("idle")] if self.started else []

    def _failed(self, data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        self.failure = str(_object(data.get("error")).get("message") or "the run failed")
        return [self._status("idle")]

    def _message(self, message_id: str, **fields: JsonValue) -> JsonObject:
        """The message as the events so far have left it, with ``fields`` added."""
        info = self._messages.setdefault(message_id, {"id": message_id, "role": "assistant"})
        info.update(fields)
        return self._event("message.updated", info=dict(info))

    def _step_started(self, data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        started: JsonObject = {"created": data.get("started")}
        return [self._message(str(data["assistantMessageID"]), time=started)]

    def _timed(self, message_id: str, event: JsonObject) -> JsonObject:
        """The step's start, and its end as the event that ended it was made."""
        created = _object(self._messages.get(message_id, {}).get("time")).get("created")
        return {"created": created, "completed": event.get("created")}

    def _step_ended(self, data: JsonObject, event: JsonObject) -> list[JsonObject]:
        message_id = str(data["assistantMessageID"])
        fields: JsonObject = {
            "finish": data.get("finish"),
            "tokens": data.get("tokens"),
            "time": self._timed(message_id, event),
        }
        finished: JsonObject = {
            "id": f"{message_id}/finish",
            "messageID": message_id,
            "type": "step-finish",
        }
        return [
            self._message(message_id, **fields),
            self._event("message.part.updated", part=finished),
        ]

    def _step_failed(self, data: JsonObject, event: JsonObject) -> list[JsonObject]:
        message_id = str(data["assistantMessageID"])
        error = str(_object(data.get("error")).get("message") or "the step failed")
        return [
            self._message(
                message_id,
                error=error,
                finish="error",
                tokens=data.get("tokens"),
                time=self._timed(message_id, event),
            )
        ]

    def _part(self, data: JsonObject, kind: str) -> str:
        return f"{data['assistantMessageID']}/{kind}/{data['ordinal']}"

    def _part_updated(self, data: JsonObject, kind: str, **fields: JsonValue) -> JsonObject:
        part: JsonObject = {
            "id": self._part(data, kind),
            "messageID": data["assistantMessageID"],
            "type": kind,
        }
        return self._event("message.part.updated", part=part | fields)

    def _part_started(self, data: JsonObject, kind: str) -> list[JsonObject]:
        return [self._part_updated(data, kind, text="")]

    def _delta(self, data: JsonObject, kind: str) -> list[JsonObject]:
        return [
            self._event(
                "message.part.delta",
                messageID=data["assistantMessageID"],
                partID=self._part(data, kind),
                field="text",
                delta=data.get("delta"),
            )
        ]

    def _part_ended(self, data: JsonObject, event: JsonObject, kind: str) -> list[JsonObject]:
        ended: JsonObject = {"end": event.get("created")}
        return [self._part_updated(data, kind, text=data.get("text"), time=ended)]

    def _tool_part(self, data: JsonObject, state: JsonObject) -> JsonObject:
        call = self._tools.setdefault(str(data["id"]), {"tool": None, "input": {}})
        part: JsonObject = {
            "id": str(data["id"]),
            "messageID": data.get("assistantMessageID"),
            "type": "tool",
            "tool": call["tool"],
            "state": {"input": call["input"], **state},
        }
        return self._event("message.part.updated", part=part)

    def _tool_started(self, data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        self._tools[str(data["id"])] = {"tool": data.get("name"), "input": {}}
        return [self._tool_part(data, {"status": "pending"})]

    def _tool_called(self, data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        self._tools.setdefault(str(data["id"]), {"tool": None, "input": {}})["input"] = _object(
            data.get("input")
        )
        return [self._tool_part(data, {"status": "running"})]

    def _tool_progress(self, data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        """The answer tool reports once OpenCode has accepted its input: that is the answer."""
        if self._tools.get(str(data["id"]), {}).get("tool") != ANSWER_TOOL:
            return []
        self.answered = True
        return [self._tool_part(data, {"status": "completed", "output": ""})]

    def _after_answer(self, data: JsonObject) -> bool:
        """Whether the event is the answer tool ending after its answer was taken."""
        return self.answered and self._tools.get(str(data["id"]), {}).get("tool") == ANSWER_TOOL

    def _tool_succeeded(self, data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        if self._after_answer(data):
            return []
        done: JsonObject = {"status": "completed", "output": _text_of(data.get("content"))}
        return [self._tool_part(data, done)]

    def _tool_failed(self, data: JsonObject, _event: JsonObject) -> list[JsonObject]:
        if self._after_answer(data):
            return []
        error = str(_object(data.get("error")).get("message") or "the tool failed")
        return [self._tool_part(data, {"status": "error", "error": error})]
