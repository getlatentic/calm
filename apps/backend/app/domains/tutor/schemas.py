from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class TutorQueryRequest(BaseModel):
    pack_id: str = Field(..., min_length=1)
    step_id: str = Field(..., min_length=1)
    question: str = Field(..., min_length=1)


class TutorQueryResponse(BaseModel):
    answer: str
    citations: list[str] = []
    refusal: bool = False
    reason: str | None = None
    metadata: dict[str, Any] | None = None
