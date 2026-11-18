"""The tags a model call is recorded under: which lesson, learner or run it belongs to."""

from __future__ import annotations

import contextlib
import contextvars
from collections.abc import Iterator
from typing import Any

_log_context: contextvars.ContextVar[dict[str, Any] | None] = contextvars.ContextVar(
    "log_context", default=None
)


@contextlib.contextmanager
def log_context(**tags: Any) -> Iterator[None]:
    """Tag the model calls made inside this block.

    Recognised tags: ``kind`` (lesson_plan | diagnostic | personalise_section |
    experiment_condition), ``correlation_id`` (groups one run), plus any free-form context
    (``plan_version_id``, ``student_id``, ``lesson_objective_id``, ``condition_code``, ...).
    ``None`` values are dropped; nested blocks merge with the enclosing tags.
    """
    merged = {**(_log_context.get() or {}), **{k: v for k, v in tags.items() if v is not None}}
    token = _log_context.set(merged)
    try:
        yield
    finally:
        _log_context.reset(token)


def current_tags() -> dict[str, Any]:
    """The tags a model call made now is recorded under."""
    return dict(_log_context.get() or {})
