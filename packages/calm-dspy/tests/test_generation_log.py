"""Every model call made through DSPy is written to the sink, under the tags of its block."""

from __future__ import annotations

import json
from pathlib import Path

import dspy
from calm.generation_log import GenerationLog, JsonLinesSink, log_context, metered
from dspy.utils import DummyLM

from calm_dspy.log_recorder import GenerationLogRecorder


class _Answer(dspy.Signature):
    question: str = dspy.InputField()
    answer: str = dspy.OutputField()


def test_a_tagged_call_is_written_as_one_json_line(tmp_path: Path) -> None:
    path = tmp_path / "calls.jsonl"
    recorder = GenerationLogRecorder(GenerationLog(JsonLinesSink(path)))
    lm = DummyLM([{"answer": "4"}])

    with dspy.context(lm=lm, callbacks=[recorder]), log_context(kind="test", lesson="t1-w01"):
        dspy.Predict(_Answer)(question="2 + 2?")

    (line,) = path.read_text(encoding="utf-8").splitlines()
    call = json.loads(line)
    assert call["tags"] == {"kind": "test", "lesson": "t1-w01"}
    assert call["response"]["completions"]
    assert call["duration_ms"] is not None


class _Failing:
    def write(self, generation: object) -> None:
        raise OSError("disk full")

    def write_all(self, generations: object) -> None:
        raise OSError("disk full")


def test_a_sink_that_fails_does_not_stop_generation() -> None:
    recorder = GenerationLogRecorder(GenerationLog(_Failing()))
    lm = DummyLM([{"answer": "4"}])

    with dspy.context(lm=lm, callbacks=[recorder]), metered() as spend:
        result = dspy.Predict(_Answer)(question="2 + 2?")

    assert result.answer == "4"
    assert spend.calls == 1
