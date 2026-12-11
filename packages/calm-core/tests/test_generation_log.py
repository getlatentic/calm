"""Every model call is recorded under the tags of the block it was made in, and kept by a sink."""

from __future__ import annotations

import json
from collections.abc import Sequence
from pathlib import Path

from calm.generation_log import (
    Generation,
    GenerationLog,
    JsonLinesSink,
    current_tags,
    log_context,
    metered,
)


def _call(tags: dict[str, object]) -> Generation:
    return Generation("openai/m", tags, {"messages": []}, {"completions": ["4"]}, 12.5, None)


def test_the_tags_of_a_block_are_the_calls_made_in_it() -> None:
    with log_context(kind="test", lesson="t1-w01"), log_context(step="core01"):
        inner = current_tags()
    assert inner == {"kind": "test", "lesson": "t1-w01", "step": "core01"}
    assert current_tags() == {}


def test_a_call_is_written_as_one_json_line(tmp_path: Path) -> None:
    path = tmp_path / "calls.jsonl"

    GenerationLog(JsonLinesSink(path)).record(_call({"kind": "test"}))

    (line,) = path.read_text(encoding="utf-8").splitlines()
    assert json.loads(line)["tags"] == {"kind": "test"}


def test_the_calls_of_a_run_are_written_together(tmp_path: Path) -> None:
    path = tmp_path / "calls.jsonl"

    with metered() as spend:
        GenerationLog(JsonLinesSink(path)).record_all([_call({"n": 1}), _call({"n": 2})])

    lines = path.read_text(encoding="utf-8").splitlines()
    assert [json.loads(line)["tags"] for line in lines] == [{"n": 1}, {"n": 2}]
    assert spend.calls == 2


def test_a_sink_that_fails_does_not_stop_generation() -> None:
    class _Broken:
        def write(self, generation: Generation) -> None:
            raise OSError("disk full")

        def write_all(self, generations: Sequence[Generation]) -> None:
            raise OSError("disk full")

    GenerationLog(_Broken()).record(_call({}))
    GenerationLog(_Broken()).record_all([_call({})])
