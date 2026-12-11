"""One benchmark run as measured, from a chat's events and the usage rows of its model calls.

A run is one ask sent to a new lesson chat. Its outcome, time and tool calls come from the
chat's events; its tokens come from the ``generation_events`` rows tagged with the chat (the
lesson agent) or with a draft the chat worked on (the second reader).
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import asdict, dataclass, field
from datetime import datetime
from typing import Any

from scripts.benchmark.prices import PER_TOKEN, PRICES

TURN_ENDS = ("turn_done", "turn_failed", "turn_stopped")


@dataclass
class Tokens:
    calls: int = 0
    input: int = 0
    cache_read: int = 0
    cache_write: int = 0
    output: int = 0
    reasoning: int = 0
    #: Calls that read less from cache than the whole prompt of the call before them.
    cache_misses: int = 0

    def add(self, usage: Mapping[str, Any] | None, *, cache_missed: bool = False) -> None:
        """Add one call, as OpenCode counts it."""
        usage = usage or {}
        self.cache_misses += cache_missed
        held = usage.get("cache")
        cache: Mapping[str, Any] = held if isinstance(held, Mapping) else {}
        self.calls += 1
        self.input += int(usage.get("input") or 0)
        self.cache_read += int(cache.get("read") or 0)
        self.cache_write += int(cache.get("write") or 0)
        self.output += int(usage.get("output") or 0)
        self.reasoning += int(usage.get("reasoning") or 0)

    def cache_share(self) -> float | None:
        """The share of prompt tokens read back from cache; None for no prompt."""
        prompt = self.input + self.cache_read + self.cache_write
        return self.cache_read / prompt if prompt else None

    def cost(self, model: str) -> float | None:
        """Dollars, or None for a model with no price recorded."""
        price = PRICES.get(model)
        if price is None:
            return None
        dollars = (
            self.input * price.input
            + self.cache_read * price.cache_read
            + self.cache_write * price.cache_write
            + (self.output + self.reasoning) * price.output
        )
        return dollars / PER_TOKEN


@dataclass(frozen=True)
class Event:
    kind: str
    data: Mapping[str, Any]
    at: datetime


@dataclass(frozen=True)
class Usage:
    """One model call's row: which model, which role made it, and its tokens."""

    model: str
    role: str
    tokens: Mapping[str, Any] | None
    #: Whether the harness found this call lost the cache of the prompt before it.
    cache_missed: bool = False


@dataclass
class Run:
    case: str
    repeat: int
    label: str
    chat_id: str
    outcome: str
    seconds: float | None
    models: list[str]
    tools: dict[str, int]
    #: Tool calls that came back as errors: each is a model call spent for nothing.
    tool_errors: int
    by_role: dict[str, Tokens] = field(default_factory=dict)
    #: Each call priced by the model that made it; None when a model it used has no price.
    dollars: float | None = None

    def cost(self) -> float | None:
        """Dollars for the whole run, or None when a model it used has no price."""
        return self.dollars

    def as_json(self) -> dict[str, Any]:
        return {**asdict(self), "cost": self.cost()}

    @classmethod
    def from_json(cls, row: Mapping[str, Any]) -> Run:
        fields = {k: v for k, v in row.items() if k != "cost"}
        fields["by_role"] = {role: Tokens(**t) for role, t in row["by_role"].items()}
        # Rows written before each call was priced hold only the run's cost.
        fields.setdefault("dollars", row.get("cost"))
        return cls(**fields)


def drafts_worked_on(events: Iterable[Event]) -> set[str]:
    """The drafts the chat's tools touched; the second reader's calls are tagged with them."""
    return {str(e.data["draft_id"]) for e in events if e.kind == "tool" and e.data.get("draft_id")}


def outcome_of(end: Event | None) -> str:
    if end is None:
        return "timed_out"
    if end.kind == "turn_done":
        return "made" if end.data.get("made") else "nothing_made"
    return "failed" if end.kind == "turn_failed" else "stopped"


def measured(
    case: str,
    repeat: int,
    label: str,
    chat_id: str,
    events: Sequence[Event],
    usage: Iterable[Usage],
) -> Run:
    """The run of one ask: ``events`` are the chat's, from its first message on."""
    asked = next((e.at for e in events if e.kind == "user_message"), None)
    end = next((e for e in events if e.kind in TURN_ENDS), None)
    by_role: dict[str, Tokens] = {}
    models: set[str] = set()
    dollars: float | None = 0.0
    for call in usage:
        by_role.setdefault(call.role, Tokens()).add(call.tokens, cache_missed=call.cache_missed)
        models.add(call.model)
        one = Tokens()
        one.add(call.tokens)
        priced = one.cost(call.model)
        dollars = None if dollars is None or priced is None else dollars + priced
    called = [e for e in events if e.kind == "tool"]
    return Run(
        case=case,
        repeat=repeat,
        label=label,
        chat_id=chat_id,
        outcome=outcome_of(end),
        seconds=(end.at - asked).total_seconds() if end and asked else None,
        models=sorted(models),
        tools=dict(Counter(str(e.data.get("tool")) for e in called)),
        tool_errors=sum(1 for e in called if e.data.get("status") == "error"),
        by_role=by_role,
        dollars=dollars,
    )
