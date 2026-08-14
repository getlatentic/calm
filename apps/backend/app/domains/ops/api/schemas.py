"""Response models for the admin ops panel."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class WorkerInfo(BaseModel):
    name: str
    online: bool
    queues: list[str]
    active: int
    reserved: int


class QueueDepth(BaseModel):
    queue: str
    depth: int


class LaunchRelayStatus(BaseModel):
    """Whether launches are still being dispatched.

    A stale ``last_success_at`` with no ``last_error_at`` means the timer stopped — nothing
    ran, so nothing failed. A fresh error beside a rising pending age means the relay is
    running and failing.
    """

    last_success_at: datetime | None
    last_error_at: datetime | None
    oldest_pending_age_seconds: float | None


class OpsHealthResponse(BaseModel):
    workers: list[WorkerInfo]
    queues: list[QueueDepth]
    launch_relay: LaunchRelayStatus


class TaskInfo(BaseModel):
    task_id: str | None
    name: str | None
    worker: str
    state: str
    args: str | None
    execution_id: str | None


class ExecutionRow(BaseModel):
    execution_id: str
    experiment_id: str
    experiment_code: str
    hypothesis: str
    status: str
    attempt_number: int
    error_category: str | None
    error_message: str | None
    created_at: str | None
    updated_at: str | None


class OpsActionResponse(BaseModel):
    ok: bool
    detail: str | None = None
    execution_id: str | None = None
    status: str | None = None
    revoked_task_id: str | None = None
