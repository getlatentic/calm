"""A model that answers from a recording of a real one, keyed by the request it is sent.

Recording wraps a real model and stores every response whole, tool calls included. Replaying
answers each request with the response recorded for it, so the programs run every real
prompt and parser; a request with no recording fails, because a changed prompt is a finding.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import dspy

RECORD_HINT = "record again with CALM_RECORD=<model id>: see test_lesson_from_files.py"


def sent(request: dspy.LMRequest) -> object:
    """What a request asks: its messages and tools."""
    return {"messages": _plain(request.messages), "tools": _plain(request.tools)}


def request_key(request: dspy.LMRequest) -> str:
    """The request's messages and tools, as a stable hash."""
    return hashlib.sha256(json.dumps(sent(request), sort_keys=True).encode()).hexdigest()


class ReplayLM(dspy.BaseLM):
    forward_contract = "typed_lm"

    def __init__(self, cassette: Path, recording: dspy.LM | None = None) -> None:
        super().__init__(model="replay/recorded", cache=False)
        self._cassette = cassette
        self._recording = recording
        self.answers: dict[str, Any] = (
            {} if recording is not None else json.loads(cassette.read_text(encoding="utf-8"))
        )
        self.calls = 0

    def forward(self, request: dspy.LMRequest) -> dspy.LMResponse:
        return self._answer(request, None)

    async def aforward(self, request: dspy.LMRequest) -> dspy.LMResponse:
        if self._recording is None:
            return self._answer(request, None)
        return self._answer(request, await self._recording.acall(request=request))

    def _answer(self, request: dspy.LMRequest, live: object) -> dspy.LMResponse:
        self.calls += 1
        key = request_key(request)
        if self._recording is not None:
            if live is None:
                live = self._recording(request=request)
            assert isinstance(live, dspy.LMResponse)
            response = live.model_dump(mode="json")
            self.answers[key] = {"request": sent(request), "response": response}
            self._cassette.write_text(json.dumps(self.answers, indent=1, sort_keys=True) + "\n")
            return dspy.LMResponse.model_validate(response)
        if key not in self.answers:
            missed = self._cassette.with_suffix(".missed.json")
            missed.write_text(json.dumps(sent(request), indent=1, sort_keys=True) + "\n")
            raise AssertionError(
                f"no recorded answer for call {self.calls} (written to {missed.name}); "
                + RECORD_HINT
            )
        return dspy.LMResponse.model_validate(self.answers[key]["response"])


def _plain(value: object) -> object:
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    if isinstance(value, list | tuple):
        return [_plain(item) for item in value]
    if isinstance(value, dict):
        return {str(key): _plain(item) for key, item in value.items()}
    return value
