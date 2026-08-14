"""Count the agent-loop failures that never reach the caller.

Two of them are invisible without this:

* ``ChatAdapter`` catches its own ``AdapterParseError`` and retries through
  ``JSONAdapter``. A recovered parse failure costs a whole extra LM call and is
  the first sign a model is drifting off-format, but nothing is raised.
* ``ReActV2`` catches ``AdapterParseError`` mid-loop, breaks, and returns a
  ``Prediction`` carrying only ``termination_reason``. Because the composing
  tools write into the draft as they go, a loop that gave up still yields a
  section — a silently short one.

A run whose sections are quietly truncated scores as data rather than as a
failure, which is how a broken arm looks merely mediocre. dspy's callback
mechanism sees both, so the counts come from the library rather than from
wrapping its methods.
"""

from __future__ import annotations

from collections import Counter
from typing import Any

from dspy.utils.callback import BaseCallback

from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.tracing import COMPLETED


class LoopObserver(BaseCallback):
    """Tallies parse failures, tool errors and non-submit loop terminations."""

    def __init__(self) -> None:
        self.parse_failures: Counter[str] = Counter()
        self.tool_errors: Counter[str] = Counter()
        self.terminations: Counter[str] = Counter()

    def on_adapter_parse_end(
        self,
        call_id: str,
        outputs: dict[str, Any] | None,
        exception: Exception | None = None,
    ) -> None:
        if exception is not None:
            self.parse_failures[type(exception).__name__] += 1

    def on_tool_end(
        self,
        call_id: str,
        outputs: dict[str, Any] | None,
        exception: Exception | None = None,
    ) -> None:
        if exception is not None:
            self.tool_errors[type(exception).__name__] += 1

    def on_module_end(
        self,
        call_id: str,
        outputs: Any,  # noqa: ANN401 — dspy hands back a Prediction or None
        exception: Exception | None = None,
    ) -> None:
        reason = getattr(outputs, "termination_reason", None)
        if reason:
            self.terminations[reason] += 1

    @property
    def abandoned_loops(self) -> int:
        """Loops that stopped without submitting — the silently short sections."""
        return sum(n for reason, n in self.terminations.items() if reason not in COMPLETED)

    def summary(self) -> str:
        completed = sum(n for r, n in self.terminations.items() if r in COMPLETED)
        parts = [f"{completed} loops submitted"]
        if self.abandoned_loops:
            gave_up = {r: n for r, n in self.terminations.items() if r not in COMPLETED}
            parts.append(f"{self.abandoned_loops} ABANDONED {gave_up}")
        if self.parse_failures:
            parts.append(f"parse failures (incl. recovered) {dict(self.parse_failures)}")
        if self.tool_errors:
            parts.append(f"tool errors {dict(self.tool_errors)}")
        return " | ".join(parts)
