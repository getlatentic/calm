"""A call that reads less from cache than the whole prompt before it lost the cache."""

from __future__ import annotations

from typing import Any

import pytest
from calm.generation_log import GenerationLog

from app.domains.content_engine.infrastructure.harness.opencode import Recorded
from app.domains.content_engine.infrastructure.harness.opencode_session import Model, Steps
from app.domains.content_engine.infrastructure.harness.prompt_cache import (
    CacheMiss,
    cache_misses,
)


def _call(fresh: int, read: int, written: int = 0) -> dict[str, Any]:
    return {"input": fresh, "output": 10, "cache": {"read": read, "write": written}}


def test_a_session_that_only_grows_reads_each_earlier_prompt_back() -> None:
    calls = [_call(5, 0, 4_000), _call(5, 4_005, 300), _call(5, 4_310, 200)]

    assert cache_misses(calls) == []


def test_a_call_that_reads_less_than_the_prompt_before_it_lost_the_cache() -> None:
    calls = [_call(5, 0, 4_000), _call(5, 4_005, 300), _call(5, 0, 4_600)]

    assert cache_misses(calls) == [CacheMiss(step=2, expected=4_310, read=0)]
    assert cache_misses(calls)[0].lost == 4_310


def test_a_session_compacted_to_a_shorter_prompt_did_not_miss() -> None:
    calls = [_call(5, 0, 160_000), _call(5, 160_005, 3_000), _call(5, 0, 31_000)]

    assert cache_misses(calls) == []


def test_a_provider_that_caches_nothing_has_no_misses() -> None:
    assert cache_misses([_call(4_000, 0), _call(4_300, 0)]) == []


def test_a_call_without_usage_leaves_the_next_unjudged() -> None:
    assert cache_misses([_call(5, 0, 4_000), None, _call(5, 100, 4_600), _call(5, 4_705, 0)]) == []


class _Kept:
    def __init__(self) -> None:
        self.written: list[Any] = []

    def write(self, generation: Any) -> None:
        self.written.append(generation)

    def write_all(self, generations: Any) -> None:
        self.written.extend(generations)


class _Agent(Recorded):
    role = "lesson_agent"


@pytest.mark.asyncio
async def test_the_harness_tags_the_call_that_lost_the_cache() -> None:
    kept = _Kept()
    steps = Steps("ses_1")
    for n, tokens in enumerate([_call(5, 0, 4_000), _call(5, 4_005, 300), _call(5, 0, 4_600)]):
        steps.messages[f"msg_{n}"] = {"id": f"msg_{n}", "role": "assistant", "tokens": tokens}

    await _Agent(Model("ergo", "http://model", "key"), GenerationLog(kept)).record(steps)

    assert [g.tags.get("cache_missed") for g in kept.written] == [None, None, 4_310]
