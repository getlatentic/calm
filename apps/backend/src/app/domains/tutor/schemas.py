from __future__ import annotations

from calm.json_types import JsonObject
from pydantic import BaseModel, Field


class TutorQueryRequest(BaseModel):
    artefact_id: str = Field(..., min_length=1)
    step_id: str = Field(..., min_length=1)
    question: str = Field(..., min_length=1)


class TutorQueryResponse(BaseModel):
    answer: str
    citations: list[str] = []
    refusal: bool = False
    reason: str | None = None
    metadata: JsonObject | None = None
