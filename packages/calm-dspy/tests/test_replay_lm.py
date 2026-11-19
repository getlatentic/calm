"""A recording answers the requests it was made from, and refuses any other."""

from __future__ import annotations

import json
from pathlib import Path

import dspy
import pytest

from calm_dspy.models.recording import RecordingLM, UnscriptedCallError, completion
from calm_dspy.models.replay import Cassette, RecordedCallError, ReplayLM, UnrecordedCallError


class Echo(dspy.Signature):
    question: str = dspy.InputField()
    answer: str = dspy.OutputField()


def _ask(lm: dspy.BaseLM, question: str) -> str:
    with dspy.context(lm=lm, adapter=dspy.ChatAdapter(use_json_adapter_fallback=False)):
        return str(dspy.ChainOfThought(Echo)(question=question).answer)


def _record(path: Path) -> Cassette:
    cassette = Cassette(path, recording=True)
    assert _ask(ReplayLM(RecordingLM(completion(answer="four")), cassette), "2 + 2?") == "four"
    return cassette


def test_a_recording_answers_the_same_request_without_the_model(tmp_path: Path) -> None:
    path = tmp_path / "calls.json"
    recorded = _record(path)

    replayed = Cassette(path)
    unused = RecordingLM()

    assert recorded.size == replayed.size == 1
    assert _ask(ReplayLM(unused, replayed), "2 + 2?") == "four"
    assert unused.sent == []
    assert replayed.missed == 0


def test_a_changed_request_is_refused_and_written_down(tmp_path: Path) -> None:
    path = tmp_path / "calls.json"
    _record(path)
    replayed = Cassette(path)

    with pytest.raises(UnrecordedCallError):
        _ask(ReplayLM(RecordingLM(), replayed), "3 + 3?")

    assert replayed.missed == 1
    missed = json.loads(replayed.missed_path.read_text(encoding="utf-8"))
    assert "3 + 3?" in json.dumps(missed)


def test_a_request_sent_twice_is_answered_once(tmp_path: Path) -> None:
    path = tmp_path / "calls.json"
    recording = Cassette(path, recording=True)
    real = RecordingLM(completion(answer="four"), completion(answer="4"))
    assert [_ask(ReplayLM(real, recording), "2 + 2?") for _ in range(2)] == ["four", "four"]
    assert len(real.sent) == 1

    replay = ReplayLM(RecordingLM(), Cassette(path))

    assert [_ask(replay, "2 + 2?") for _ in range(2)] == ["four", "four"]


def test_a_failed_call_is_sent_again_and_replays_in_order(tmp_path: Path) -> None:
    path = tmp_path / "calls.json"
    recording = Cassette(path, recording=True)
    real = RecordingLM()
    with pytest.raises(UnscriptedCallError):
        _ask(ReplayLM(real, recording), "2 + 2?")
    real.replies.append(completion(answer="four"))
    assert _ask(ReplayLM(real, recording), "2 + 2?") == "four"

    replay = ReplayLM(RecordingLM(), Cassette(path))

    with pytest.raises(RecordedCallError, match="UnscriptedCallError"):
        _ask(replay, "2 + 2?")
    assert _ask(replay, "2 + 2?") == "four"


def test_a_call_that_failed_when_recorded_fails_again(tmp_path: Path) -> None:
    path = tmp_path / "calls.json"
    recording = Cassette(path, recording=True)
    with pytest.raises(UnscriptedCallError):
        _ask(ReplayLM(RecordingLM(), recording), "2 + 2?")

    replayed = Cassette(path)
    with pytest.raises(RecordedCallError, match="UnscriptedCallError"):
        _ask(ReplayLM(RecordingLM(), replayed), "2 + 2?")
    assert replayed.missed == 0


def test_a_recorded_answer_keeps_the_order_the_model_wrote_its_fields_in(tmp_path: Path) -> None:
    """A tool's error can quote its arguments, so their order reaches the next request."""
    path = tmp_path / "calls.json"
    request = dspy.LMRequest.from_call(model="m", messages=[{"role": "user", "content": "Q?"}])
    response = dspy.LMResponse.from_text("A", model="m").model_copy(
        update={"metadata": {"zeta": 1, "alpha": 2}}
    )
    Cassette(path, recording=True).keep(request, response)

    replayed = Cassette(path).answer(request)

    assert list(replayed.metadata) == ["zeta", "alpha"]


class ToolCaller(RecordingLM):
    @property
    def supports_function_calling(self) -> bool:
        return True


def test_the_stand_in_reports_the_model_it_replaces() -> None:
    real = ToolCaller(model="openai/deepseek-v4-flash")
    real.model_type = "responses"
    real.kwargs["temperature"] = 0.0

    stand_in = ReplayLM(real, Cassette(Path("unused.json"), recording=True))

    assert (stand_in.model, stand_in.model_type) == (real.model, "responses")
    assert stand_in.kwargs == real.kwargs
    assert stand_in.supports_function_calling
