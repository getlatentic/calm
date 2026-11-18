"""A DSPy callback that records every model call, with its token usage."""

from __future__ import annotations

from contextlib import AbstractContextManager
from dataclasses import dataclass, field
from time import perf_counter
from typing import Any

import dspy
from dspy.utils.callback import BaseCallback
from dspy.utils.usage_tracker import UsageTracker

from calm.generation_log.context import current_tags
from calm.generation_log.log import Generation, GenerationLog, jsonable


def _request(inputs: dict[str, Any] | None) -> dict[str, Any]:
    inputs = inputs or {}
    request: dict[str, Any] = {}
    if inputs.get("messages") is not None:
        request["messages"] = jsonable(inputs["messages"])
    if inputs.get("prompt") is not None:
        request["prompt"] = jsonable(inputs["prompt"])
    params = {
        key: jsonable(value) for key, value in inputs.items() if key not in {"messages", "prompt"}
    }
    if params:
        request["params"] = params
    return request


def _response(outputs: Any) -> dict[str, Any]:
    return {} if outputs is None else {"completions": jsonable(outputs)}


class CallUsage(UsageTracker):
    """The tokens of one call, passed on to any tracker counting the calls around it.

    DSPy hands a callback the call's outputs, which carry no usage; it reports usage only
    to the tracker in its settings. So each call is given a tracker of its own.
    """

    def __init__(self, outer: UsageTracker | None) -> None:
        super().__init__()
        self._outer = outer

    def add_usage(self, lm: str, usage_entry: dict[str, Any]) -> None:
        super().add_usage(lm, usage_entry)
        if self._outer is not None:
            self._outer.add_usage(lm, usage_entry)

    def tokens(self) -> dict[str, Any] | None:
        """The call's usage as the provider reported it; ``None`` for a cached answer."""
        totals = list(self.get_total_tokens().values())
        return jsonable(totals[0]) if totals else None


@dataclass
class _Call:
    request: dict[str, Any]
    model: str
    tags: dict[str, Any]
    usage: CallUsage
    scope: AbstractContextManager[None]
    started_at: float = field(default_factory=perf_counter)

    def close(self) -> None:
        """Hand the settings back as they were before the call."""
        try:
            self.scope.__exit__(None, None, None)
        except ValueError:
            # The call ended in another context than it began in, which leaves the
            # settings in that context untouched; the usage is still this call's.
            pass


class GenerationLogRecorder(BaseCallback):
    """Records each DSPy model call; ``log_context`` tags the records."""

    def __init__(self, log: GenerationLog) -> None:
        self._log = log
        self._calls: dict[str, _Call] = {}

    def on_lm_start(self, call_id: str, instance: object, inputs: dict[str, object]) -> None:
        model = str(getattr(instance, "model", None) or instance.__class__.__name__)
        usage = CallUsage(dspy.settings.get("usage_tracker"))
        scope = dspy.context(usage_tracker=usage)
        scope.__enter__()
        self._calls[call_id] = _Call(_request(inputs), model, current_tags(), usage, scope)

    def on_lm_end(
        self, call_id: str, outputs: object | None, exception: Exception | None = None
    ) -> None:
        call = self._calls.pop(call_id, None)
        if call is None:
            return
        call.close()
        response = {"error": str(exception)} if exception is not None else _response(outputs)
        self._log.record(
            Generation(
                model=call.model,
                tags=call.tags,
                request=call.request,
                response=response,
                duration_ms=round((perf_counter() - call.started_at) * 1000, 1),
                token_usage=call.usage.tokens(),
            )
        )
