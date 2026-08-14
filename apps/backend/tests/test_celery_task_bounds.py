"""Celery reliability bounds: a generation task can't outrun the broker visibility_timeout.

acks_late (on the experiment tasks) means the Redis broker redelivers any message not acked
within ``visibility_timeout``. So the worst-case task wall-time MUST stay under it, or a long
(or hung) generation gets a duplicate delivery. These pin both halves of that invariant — the
per-LLM-call timeout that bounds task wall-time, and the visibility_timeout/prefetch/acks_late
config — as a drift guard (no DB, no network; pure construction + conf reads).
"""

from __future__ import annotations

import pytest

import app.domains.assessments.tasks  # noqa: F401  # registers generate_student_pack
import app.domains.experiments.tasks  # noqa: F401  # registers the @celery_app.task entries
from app.infra.celery_app import celery_app
from app.infra.dspy_lm import LLM_REQUEST_TIMEOUT_SECONDS, build_dspy_lm

# A single H1/H2 generation makes a bounded number of LLM calls (H1 ≤ ~5 conditions, H2 ≤ ~4
# focal learners × P0/P1, each with a validation retry). 16 is a generous ceiling.
_GENEROUS_LLM_CALL_CEILING = 16
# Re-entrant generation tasks: claim/finalize under a row lock, so a redelivery is safe.
_DURABLE_TASKS = (
    "experiments.run_conditioned_execution",
    "experiments.retry_condition_run",
    "assessments.generate_student_pack",
)


def test_dspy_lm_has_a_bounded_per_call_timeout() -> None:
    lm = build_dspy_lm()
    assert lm.kwargs.get("timeout") == LLM_REQUEST_TIMEOUT_SECONDS
    assert LLM_REQUEST_TIMEOUT_SECONDS > 0


def test_visibility_timeout_exceeds_worst_case_task_walltime() -> None:
    # Both broker AND result backend use the Redis transport — both must carry the override.
    for opts_key in ("broker_transport_options", "result_backend_transport_options"):
        visibility_timeout = celery_app.conf[opts_key]["visibility_timeout"]
        assert visibility_timeout > LLM_REQUEST_TIMEOUT_SECONDS * _GENEROUS_LLM_CALL_CEILING, (
            f"{opts_key} visibility_timeout {visibility_timeout}s must exceed the bounded "
            f"task wall-time so acks_late never redelivers a healthy generation"
        )


def test_prefetch_is_one() -> None:
    # A prefetched-but-unstarted message sits unacked under acks_late and could itself hit
    # visibility_timeout; a single solo worker on long tasks gains nothing from prefetching.
    assert celery_app.conf.worker_prefetch_multiplier == 1


def test_durable_generation_tasks_are_acks_late() -> None:
    # The re-entrant tasks must ack late + requeue on worker loss so a crash/deploy redelivers
    # instead of stranding the execution at RUNNING.
    for name in _DURABLE_TASKS:
        task = celery_app.tasks[name]
        assert task.acks_late is True, f"{name} must be acks_late"
        assert task.reject_on_worker_lost is True, f"{name} must reject_on_worker_lost"


def test_publish_fails_fast_on_a_down_broker() -> None:
    # An API enqueue to a down broker must surface a quick 503, not hang: a bounded publish
    # retry policy + a short connect timeout keep the worst case under ~1-2s.
    policy = celery_app.conf.task_publish_retry_policy
    assert policy["max_retries"] <= 3, "publish must not retry for long on a down broker"
    assert celery_app.conf.broker_transport_options.get("socket_connect_timeout"), (
        "a bounded socket_connect_timeout is needed so a down broker fails the publish fast"
    )


def test_max_task_deliveries_is_a_small_positive_bound() -> None:
    from app.shared.worker_delivery import MAX_TASK_DELIVERIES

    # Tolerates a transient crash/deploy mid-task, but still bounds a true poison loop.
    assert 1 <= MAX_TASK_DELIVERIES <= 10


def test_enqueue_task_maps_broker_down_to_a_typed_error(monkeypatch) -> None:
    from celery.exceptions import OperationalError

    from app.infra import celery_dispatch

    def _raise(*_args: object, **_kwargs: object) -> None:
        raise OperationalError("broker unreachable")

    monkeypatch.setattr(celery_app, "send_task", _raise)
    with pytest.raises(celery_dispatch.BrokerUnavailableError):
        celery_dispatch.enqueue_task("experiments.run_conditioned_execution", args=["EXE-x"])


def test_task_time_limit_sits_above_worst_case_and_below_visibility() -> None:
    # The prefork hard kill must NOT fire on a legitimate run (≤ ~16 LLM calls × 300s) yet must
    # land below visibility_timeout so a kill+redelivery can't overlap a visibility redelivery.
    time_limit = celery_app.conf.task_time_limit
    assert time_limit is not None
    assert time_limit > LLM_REQUEST_TIMEOUT_SECONDS * _GENEROUS_LLM_CALL_CEILING, (
        "task_time_limit must exceed the bounded legit task wall-time so it never kills real work"
    )
    visibility_timeout = celery_app.conf.broker_transport_options["visibility_timeout"]
    assert time_limit < visibility_timeout, (
        "task_time_limit must be under visibility_timeout so a timeout-kill+redelivery doesn't "
        "race a broker visibility redelivery"
    )


def test_fork_safe_pool_disposal_handler_runs() -> None:
    # Each prefork child must drop the engine pools it inherited across fork; the handler is a
    # pure reference-drop (close=False), so it must run without touching the DB or raising.
    from app.infra.celery_app import _dispose_inherited_db_pools

    _dispose_inherited_db_pools()


def test_revoke_passes_the_configured_terminate_flag(monkeypatch) -> None:
    from app.domains.ops.application import celery_ops

    captured: dict[str, object] = {}
    monkeypatch.setattr(
        celery_ops.celery_app.control,
        "revoke",
        lambda task_id, terminate=False: captured.update(task_id=task_id, terminate=terminate),
    )
    celery_ops.revoke_task("task-123")
    # Defaults off (solo-safe); prod sets CELERY_WORKER_TERMINATE_ON_REVOKE=true.
    assert captured == {"task_id": "task-123", "terminate": celery_ops._TERMINATE_ON_REVOKE}
