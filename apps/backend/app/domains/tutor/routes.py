from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.compiler.models.compiler import TutoringPack
from app.domains.events.models.events import Event
from app.domains.tutor.schemas import TutorQueryRequest, TutorQueryResponse
from app.domains.tutor.services.tutor_service import TutorService

router = APIRouter(prefix="/tutor", tags=["tutor"])


@router.post("/query", response_model=TutorQueryResponse)
async def query_tutor(
    payload: TutorQueryRequest,
    db: AsyncSession = Depends(get_db),
) -> TutorQueryResponse:
    result = await db.execute(
        select(TutoringPack).filter(TutoringPack.pack_id == payload.pack_id)
    )
    pack = result.scalars().first()
    if pack is None:
        raise HTTPException(status_code=404, detail="pack_not_found")

    steps = pack.manifest_json.get("steps", []) if pack.manifest_json else []
    step = next((item for item in steps if item.get("step_id") == payload.step_id), None)
    if step is None:
        response = TutorQueryResponse(
            answer="I can only help with the current step in this pack.",
            citations=[],
            refusal=True,
            reason="step_not_found",
        )
    else:
        service = TutorService()
        try:
            response = await service.answer_question(
                pack_manifest=pack.manifest_json or {},
                step=step,
                question=payload.question,
            )
        except ValueError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc

    event = Event(
        event_id=f"EV-{uuid.uuid4().hex[:12]}",
        student_id=None,
        pack_id=payload.pack_id,
        event_type="tutor_query",
        payload={
            "question": payload.question,
            "response": response.model_dump(),
        },
        event_timestamp=datetime.now(timezone.utc),
    )
    db.add(event)
    await db.commit()

    return response
