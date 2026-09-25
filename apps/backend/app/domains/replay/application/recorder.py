"""Cross-cutting capture of every LLM call into the replay log.

``GenerationReplayRecorder`` is a DSPy callback registered globally in
``app.dspy_setup``; it persists each LM call to ``generation_events`` using the sync
session (so it works from both async request handlers and jobs' processes).
``replay_context(...)`` is the seam app code uses to tag the calls it makes with
meaningful context (which lesson plan, student, objective, experiment condition),
so the recorded events can be grouped and labelled for replay.
"""

from __future__ import annotations

import contextlib
import contextvars
import logging
from collections.abc import Iterator
from time import perf_counter
from typing import Any

from dspy.utils.callback import BaseCallback

from app.db.session import SessionLocal
from app.domains.replay.models.generation_event import GenerationEvent

logger = logging.getLogger(__name__)

# Tags applied to every LM call made within an active replay_context() block.
_replay_context: contextvars.ContextVar[dict[str, Any] | None] = contextvars.ContextVar(
    "replay_context", default=None
)

_MAX_DEPTH = 6


@contextlib.contextmanager
def replay_context(**tags: Any) -> Iterator[None]:
    """Tag the LM calls made inside this block for the replay log.

    Recognised tags: ``kind`` (lesson_plan | diagnostic | personalise_section |
    experiment_condition), ``correlation_id`` (groups one replayable run), plus
    any free-form context (``plan_version_id``, ``student_id``,
    ``lesson_objective_id``, ``condition_code``, ...). ``None`` values are dropped;
    nested blocks merge with the enclosing tags.
    """
    merged = {**(_replay_context.get() or {}), **{k: v for k, v in tags.items() if v is not None}}
    token = _replay_context.set(merged)
    try:
        yield
    finally:
        _replay_context.reset(token)


def _jsonable(value: Any, depth: int = 0) -> Any:
    """Coerce arbitrary LM inputs/outputs into a JSON-serialisable structure."""
    if depth > _MAX_DEPTH:
        return str(value)
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, dict):
        return {str(key): _jsonable(item, depth + 1) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_jsonable(item, depth + 1) for item in value]
    return str(value)


def _extract_request(inputs: dict[str, Any] | None) -> dict[str, Any]:
    inputs = inputs or {}
    request: dict[str, Any] = {}
    if inputs.get("messages") is not None:
        request["messages"] = _jsonable(inputs["messages"])
    if inputs.get("prompt") is not None:
        request["prompt"] = _jsonable(inputs["prompt"])
    params = {
        key: _jsonable(value) for key, value in inputs.items() if key not in {"messages", "prompt"}
    }
    if params:
        request["params"] = params
    return request


def _extract_response(outputs: Any) -> dict[str, Any]:
    if outputs is None:
        return {}
    return {"completions": _jsonable(outputs)}


def _extract_usage(outputs: Any) -> dict[str, Any] | None:
    usage = outputs.get("usage") if isinstance(outputs, dict) else None
    usage = usage or getattr(outputs, "usage", None)
    return _jsonable(usage) if usage else None


class GenerationReplayRecorder(BaseCallback):
    """Persists each DSPy LM call to ``generation_events``.

    Failures here are swallowed and logged — replay logging must never break
    generation. Records every LM call; ``replay_context(...)`` enriches the rows.
    """

    def __init__(self) -> None:
        # call_id -> (started_at, request, model, tags)
        self._calls: dict[str, tuple[float, dict[str, Any], str, dict[str, Any]]] = {}

    def on_lm_start(self, call_id: str, instance: object, inputs: dict[str, object]) -> None:
        model = str(getattr(instance, "model", None) or instance.__class__.__name__)
        tags = dict(_replay_context.get() or {})
        self._calls[call_id] = (perf_counter(), _extract_request(inputs), model, tags)

    def on_lm_end(
        self, call_id: str, outputs: object | None, exception: Exception | None = None
    ) -> None:
        started_at, request, model, tags = self._calls.pop(
            call_id, (perf_counter(), {}, "unknown", {})
        )
        duration_ms = round((perf_counter() - started_at) * 1000, 1)
        kind = str(tags.pop("kind", "lm_call"))
        correlation_id = (
            tags.pop("correlation_id", None)
            or tags.get("plan_version_id")
            or tags.get("artefact_plan_id")
        )
        response = (
            {"error": str(exception)} if exception is not None else _extract_response(outputs)
        )
        self._persist(
            kind=kind,
            model=model,
            correlation_id=str(correlation_id) if correlation_id is not None else None,
            context=_jsonable(tags),
            request=request,
            response=response,
            duration_ms=duration_ms,
            token_usage=_extract_usage(outputs),
        )

    def _persist(self, **fields: Any) -> None:
        try:
            with SessionLocal() as session:
                session.add(GenerationEvent(**fields))
                session.commit()
        except Exception:  # noqa: BLE001 - replay logging must never break generation
            logger.warning("replay: failed to persist generation event", exc_info=True)
