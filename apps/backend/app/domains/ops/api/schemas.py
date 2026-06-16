"""Response models for the admin ops panel."""

from __future__ import annotations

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


class OpsHealthResponse(BaseModel):
    workers: list[WorkerInfo]
    queues: list[QueueDepth]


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
