"""Whether each model call of a run read the prompt before it back from the provider's cache.

OpenCode does the caching: each call resends the session's whole history, so the prompt of a call
starts with the prompt of the call before it, and a provider that caches prompts reads that
earlier prompt back. A call whose prompt is no shorter but reads less lost the cache: something
before its new turn changed, such as a tool list, and the provider charged the whole prompt
again. A prompt that shrank is OpenCode compacting a session near its context window, its own
choice and no miss. Calls of one run follow each other within seconds, so a cache that has
simply expired is not the cause either.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

#: Tokens a cache read may fall short of the earlier prompt by: DeepSeek caches in 64-token
#: blocks, so the last part block of a prompt is never read back.
SLACK_TOKENS = 128


@dataclass(frozen=True)
class CacheMiss:
    """A call that read less from cache than the whole prompt before it."""

    step: int
    #: The earlier prompt's tokens, which an unchanged history reads back whole.
    expected: int
    read: int

    @property
    def lost(self) -> int:
        return self.expected - self.read


def _read(usage: Mapping[str, Any]) -> int:
    cache = usage.get("cache")
    return int(cache.get("read") or 0) if isinstance(cache, Mapping) else 0


def _prompt(usage: Mapping[str, Any]) -> int:
    cache = usage.get("cache")
    written = int(cache.get("write") or 0) if isinstance(cache, Mapping) else 0
    return int(usage.get("input") or 0) + _read(usage) + written


def cache_misses(usages: Sequence[Mapping[str, Any] | None]) -> list[CacheMiss]:
    """The calls of one run, in order, that lost the cache.

    There are none when the run read nothing from cache: its provider does not cache prompts.
    A call without usage breaks the chain, since the prompt before the next one is unknown.
    """
    if not any(usage and _read(usage) for usage in usages):
        return []
    misses: list[CacheMiss] = []
    before: int | None = None
    for step, usage in enumerate(usages):
        if usage is None:
            before = None
            continue
        if before is not None and _lost_cache(usage, before):
            misses.append(CacheMiss(step, before, _read(usage)))
        before = _prompt(usage)
    return misses


def _lost_cache(usage: Mapping[str, Any], before: int) -> bool:
    """Whether a call whose prompt still holds the earlier one read less of it from cache."""
    holds_earlier = _prompt(usage) + SLACK_TOKENS >= before
    return holds_earlier and _read(usage) + SLACK_TOKENS < before
