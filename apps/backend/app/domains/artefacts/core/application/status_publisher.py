from __future__ import annotations

import json

from app.domains.artefacts.core.infrastructure.models import ArtefactBuildJob
from app.infra.redis_client import get_async_redis_client, get_redis_client
from app.shared.json_types import JsonObject


def _serialize_job(job: ArtefactBuildJob) -> JsonObject:
    return {
        "artefact_build_job_id": job.job_id,
        "artefact_type": job.artefact_type,
        "scope": job.scope,
        "plan_version_id": job.plan_version_id,
        "artefact_plan_id": job.source_artefact_plan_id,
        "artefact_id": job.artefact_id,
        "learner_id": job.student_id,
        "batch_id": job.batch_id,
        "status": job.status,
        "error_message": job.error_message,
        "created_at": job.created_at.isoformat() if job.created_at else None,
        "updated_at": job.updated_at.isoformat() if job.updated_at else None,
    }


def publish_build_job_status(job: ArtefactBuildJob) -> None:
    try:
        client = get_redis_client()
    except Exception:
        return

    payload = json.dumps(_serialize_job(job))
    channels = ["artefact_jobs", f"artefact_jobs:{job.plan_version_id}"]
    if job.batch_id:
        channels.append(f"artefact_jobs:batch:{job.batch_id}")
    for channel in channels:
        try:
            client.publish(channel, payload)
        except Exception:
            continue


async def publish_build_job_status_async(job: ArtefactBuildJob) -> None:
    try:
        client = get_async_redis_client()
    except Exception:
        return

    payload = json.dumps(_serialize_job(job))
    channels = ["artefact_jobs", f"artefact_jobs:{job.plan_version_id}"]
    if job.batch_id:
        channels.append(f"artefact_jobs:batch:{job.batch_id}")
    for channel in channels:
        try:
            await client.publish(channel, payload)
        except Exception:
            continue
