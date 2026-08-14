"""Admin ops panel API: Celery/queue health + execution recovery.

All routes are gated on ``ops:*`` — held by ``admin`` (and the global-wildcard
``researcher``). Reads use ``act="read"``; state-changing actions use
``act="manage"`` so a read-only ops viewer can be granted later without the
ability to terminate or re-dispatch.
"""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.ops.api.deps import launch_relay_heartbeat, pending_launch_events
from app.domains.ops.api.schemas import (
    ExecutionRow,
    LaunchRelayStatus,
    OpsActionResponse,
    OpsHealthResponse,
    QueueDepth,
    TaskInfo,
    WorkerInfo,
)
from app.domains.ops.application import celery_ops, execution_ops
from app.domains.ops.application.launch_relay_health import (
    LaunchRelayHeartbeat,
    PendingLaunchEvents,
    read_launch_relay_health,
)
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.time import utc_now

router = APIRouter(prefix="/ops", tags=["ops"])


@router.get("/health", response_model=OpsHealthResponse)
async def ops_health(
    heartbeat: LaunchRelayHeartbeat = Depends(launch_relay_heartbeat),
    pending: PendingLaunchEvents = Depends(pending_launch_events),
    _: Actor = Depends(requires(obj="ops:*", act="read")),
) -> OpsHealthResponse:
    workers = await asyncio.to_thread(celery_ops.worker_health)
    queues = await asyncio.to_thread(celery_ops.queue_depths)
    relay = await read_launch_relay_health(heartbeat, pending, now=utc_now())
    return OpsHealthResponse(
        workers=[WorkerInfo.model_validate(worker) for worker in workers],
        queues=[QueueDepth.model_validate(queue) for queue in queues],
        launch_relay=LaunchRelayStatus(
            last_success_at=relay.last_success_at,
            last_error_at=relay.last_error_at,
            oldest_pending_age_seconds=relay.oldest_pending_age_seconds,
        ),
    )


@router.get("/tasks", response_model=list[TaskInfo])
async def ops_tasks(_: Actor = Depends(requires(obj="ops:*", act="read"))) -> list[TaskInfo]:
    tasks = await asyncio.to_thread(celery_ops.list_tasks)
    return [TaskInfo.model_validate(t) for t in tasks]


@router.post("/tasks/{task_id}/revoke", response_model=OpsActionResponse)
async def ops_revoke_task(
    task_id: str, _: Actor = Depends(requires(obj="ops:*", act="manage"))
) -> OpsActionResponse:
    await asyncio.to_thread(celery_ops.revoke_task, task_id)
    return OpsActionResponse(ok=True)


@router.get("/executions", response_model=list[ExecutionRow])
async def ops_executions(
    status: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    _: Actor = Depends(requires(obj="ops:*", act="read")),
) -> list[ExecutionRow]:
    rows = await execution_ops.recent_executions(db, limit=limit, status=status)
    return [ExecutionRow.model_validate(r) for r in rows]


@router.post("/executions/{execution_id}/redispatch", response_model=OpsActionResponse)
async def ops_redispatch(
    execution_id: str,
    db: AsyncSession = Depends(get_db),
    _: Actor = Depends(requires(obj="ops:*", act="manage")),
) -> OpsActionResponse:
    return OpsActionResponse.model_validate(await execution_ops.redispatch(db, execution_id))


@router.post("/executions/{execution_id}/cancel", response_model=OpsActionResponse)
async def ops_cancel(
    execution_id: str,
    db: AsyncSession = Depends(get_db),
    _: Actor = Depends(requires(obj="ops:*", act="manage")),
) -> OpsActionResponse:
    return OpsActionResponse.model_validate(await execution_ops.cancel(db, execution_id))
