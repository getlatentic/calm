from __future__ import annotations

import json
from typing import Any

from app.domains.compiler.models.compiler import CompilerJob
from app.infra.redis_client import get_redis_client, get_async_redis_client


def _serialize_job(job: CompilerJob) -> dict[str, Any]:
    return {
        "job_id": job.job_id,
        "plan_version_id": job.plan_version_id,
        "status": job.status,
        "pack_id": job.pack_id,
        "student_id": job.student_id,
        "program_id": job.program_id,
        "batch_id": job.batch_id,
        "error_message": job.error_message,
        "created_at": job.created_at.isoformat() if job.created_at else None,
        "updated_at": job.updated_at.isoformat() if job.updated_at else None,
    }


def publish_job_status(job: CompilerJob) -> None:
    """Sync version for Celery callbacks and non-async contexts."""
    try:
        client = get_redis_client()
    except Exception:
        return

    payload = json.dumps(_serialize_job(job))
    channels = ["compiler_jobs", f"compiler_jobs:{job.plan_version_id}"]
    if job.batch_id:
        channels.append(f"personalization:{job.batch_id}")
    for channel in channels:
        try:
            client.publish(channel, payload)
        except Exception:
            continue


async def publish_job_status_async(job: CompilerJob) -> None:
    """Async version for use within async handlers."""
    try:
        client = get_async_redis_client()
    except Exception:
        return

    payload = json.dumps(_serialize_job(job))
    channels = ["compiler_jobs", f"compiler_jobs:{job.plan_version_id}"]
    if job.batch_id:
        channels.append(f"personalization:{job.batch_id}")
    for channel in channels:
        try:
            await client.publish(channel, payload)
        except Exception:
            continue
