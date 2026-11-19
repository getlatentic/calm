"""A model that answers from a recording of a real one, keyed by the request it is sent.

Recording calls the real model and keeps every response whole, tool calls included.
Replaying answers each request with the response recorded for it, so a program runs every
real prompt and parser with no provider. A request with no recording fails: a changed
prompt is a finding, and the request is written beside the cassette to compare.

The replaying LM stands in for the LM it was built from: it takes that LM's model name,
call type and capabilities, because DSPy's adapters read them to decide how tools and
outputs are sent. A stand-in that reported no native tools would render other requests.
"""

from __future__ import annotations

import hashlib
import json
import threading
from pathlib import Path
from typing import Any

import dspy

RECORD_HINT = "record again; the test that reads this cassette says how"


class UnrecordedCallError(RuntimeError):
    """The program sent a request the cassette has no answer for."""


class RecordedCallError(RuntimeError):
    """The call failed when it was recorded; the message is the original error."""


def sent(request: dspy.LMRequest) -> object:
    """What a request asks: its messages and tools."""
    return {"messages": _plain(request.messages), "tools": _plain(request.tools)}


def request_key(request: dspy.LMRequest) -> str:
    """The request's messages and tools, as a stable hash."""
    return hashlib.sha256(json.dumps(sent(request), sort_keys=True).encode()).hexdigest()


class Cassette:
    """Every outcome of every request in one run, shared by all of the run's LMs.

    One request has one answer. While recording, a request that already has an answer is
    answered from the cassette rather than sent again, so two cells whose requests are
    byte-identical get the same answer whichever runs first, recorded or replayed. A failed
    call is kept as an outcome, replays as a ``RecordedCallError`` carrying the original
    error, and is sent again when it recurs; replay gives the outcomes back in that order.

    A recording starts empty, so outcomes of requests the program no longer sends do not
    stay behind. The file is rewritten after each outcome, so a run that stops part way
    keeps what it paid for.
    """

    def __init__(self, path: Path, *, recording: bool = False) -> None:
        self.path = path
        self.recording = recording
        self.missed_path = path.with_suffix(".missed.json")
        self._lock = threading.Lock()
        self._calls: dict[str, Any] = (
            {} if recording else json.loads(path.read_text(encoding="utf-8"))
        )
        self._replayed: dict[str, int] = {}
        self._missed: list[object] = []

    def answer(self, request: dspy.LMRequest) -> dspy.LMResponse:
        """The next recorded outcome of *request*; a miss is written down and raised."""
        key = request_key(request)
        with self._lock:
            outcome = self._next_outcome(key)
            if outcome is None:
                self._missed.append(sent(request))
                self._write(self.missed_path, self._missed)
                missed = len(self._missed)
        if outcome is None:
            raise UnrecordedCallError(
                f"no recorded answer ({missed} missed, written to {self.missed_path.name}); "
                + RECORD_HINT
            )
        if "error" in outcome:
            raise RecordedCallError(outcome["error"])
        return dspy.LMResponse.model_validate(outcome["response"])

    def recorded_answer(self, request: dspy.LMRequest) -> dspy.LMResponse | None:
        """The answer already recorded for *request*, if it has one."""
        with self._lock:
            call = self._calls.get(request_key(request))
        answered = [o for o in call["outcomes"] if "response" in o] if call else []
        return dspy.LMResponse.model_validate(answered[0]["response"]) if answered else None

    def keep(self, request: dspy.LMRequest, response: dspy.LMResponse) -> dspy.LMResponse:
        """Record *response*, unless the request was answered meanwhile; the answer either way.

        Two identical requests in flight at once both reach the model; the answer stored
        first is the one every caller of that request gets, as replay will give it.
        """
        with self._lock:
            call = self._call(request)
            answered = [o for o in call["outcomes"] if "response" in o]
            if answered:
                return dspy.LMResponse.model_validate(answered[0]["response"])
            call["outcomes"].append({"response": response.model_dump(mode="json")})
            self._write(self.path, self._calls)
        return response

    def keep_error(self, request: dspy.LMRequest, error: BaseException) -> None:
        with self._lock:
            call = self._call(request)
            call["outcomes"].append({"error": f"{type(error).__name__}: {error}"})
            self._write(self.path, self._calls)

    def _call(self, request: dspy.LMRequest) -> dict[str, Any]:
        """The request's entry, made empty if it has none; the caller holds the lock."""
        entry: dict[str, Any] = self._calls.setdefault(
            request_key(request), {"request": sent(request), "outcomes": []}
        )
        return entry

    def _next_outcome(self, key: str) -> dict[str, Any] | None:
        call = self._calls.get(key)
        if call is None:
            return None
        outcomes: list[dict[str, Any]] = call["outcomes"]
        index = self._replayed.get(key, 0)
        self._replayed[key] = index + 1
        return outcomes[min(index, len(outcomes) - 1)]

    @property
    def size(self) -> int:
        """How many distinct requests the cassette holds."""
        return len(self._calls)

    @property
    def missed(self) -> int:
        """How many requests this run sent that had no answer."""
        return len(self._missed)

    @staticmethod
    def _write(path: Path, value: object) -> None:
        scratch = path.with_suffix(".partial")
        # Not sorted: a response is kept exactly as the model sent it. A tool's error can quote
        # the arguments it was given, so reordering their keys changes what the next request says.
        scratch.write_text(json.dumps(value, indent=1) + "\n", encoding="utf-8")
        scratch.replace(path)


class ReplayLM(dspy.BaseLM):
    """*lm*'s answers from *cassette*, or *lm*'s real ones recorded into it."""

    forward_contract = "typed_lm"

    def __init__(self, lm: dspy.BaseLM, cassette: Cassette) -> None:
        super().__init__(model=lm.model, model_type=lm.model_type, cache=False)
        self.kwargs = dict(lm.kwargs)
        self._lm = lm
        self._cassette = cassette

    @property
    def supports_function_calling(self) -> bool:
        return bool(self._lm.supports_function_calling)

    @property
    def supports_reasoning(self) -> bool:
        return bool(self._lm.supports_reasoning)

    @property
    def supports_response_schema(self) -> bool:
        return bool(self._lm.supports_response_schema)

    @property
    def supported_params(self) -> set[str]:
        return set(self._lm.supported_params)

    def forward(self, request: dspy.LMRequest) -> dspy.LMResponse:
        if not self._cassette.recording:
            return self._cassette.answer(request)
        if (answered := self._cassette.recorded_answer(request)) is not None:
            return answered
        try:
            live = self._lm(request=request)
        except Exception as error:
            self._cassette.keep_error(request, error)
            raise
        return self._kept(request, live)

    async def aforward(self, request: dspy.LMRequest) -> dspy.LMResponse:
        if not self._cassette.recording:
            return self._cassette.answer(request)
        if (answered := self._cassette.recorded_answer(request)) is not None:
            return answered
        try:
            live = await self._lm.acall(request=request)
        except Exception as error:
            self._cassette.keep_error(request, error)
            raise
        return self._kept(request, live)

    def _kept(self, request: dspy.LMRequest, live: object) -> dspy.LMResponse:
        if not isinstance(live, dspy.LMResponse):
            raise TypeError(f"{self._lm.model} returned {type(live).__name__}, not an LMResponse")
        return self._cassette.keep(request, live)


def _plain(value: object) -> object:
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    if isinstance(value, list | tuple):
        return [_plain(item) for item in value]
    if isinstance(value, dict):
        return {str(key): _plain(item) for key, item in value.items()}
    return value
