from __future__ import annotations

import json
import os
from typing import Any

import dspy
from pydantic import BaseModel, Field, ValidationError

from app.domains.tutor.dspy.modules.tutor import TutorModule
from app.domains.tutor.schemas import TutorQueryResponse


class TutorResponsePayload(BaseModel):
    answer: str = Field(..., min_length=1)
    citations: list[str] = []
    refusal: bool = False
    reason: str | None = None


class TutorService:
    def __init__(self) -> None:
        model_name = os.getenv("DSPY_MODEL", "openrouter/openai/gpt-oss-120b")
        self.model_name = model_name
        self.lm = dspy.LM(model=model_name)
        self.module = TutorModule()

    def _schema_hint(self) -> str:
        return (
            'Return JSON: {"answer": string, "citations": ["ITEM_ID"], '
            '"refusal": boolean, "reason": string|null}.'
        )

    def _parse_payload(self, payload: Any) -> TutorResponsePayload:
        if isinstance(payload, str):
            payload = json.loads(payload)
        if not isinstance(payload, dict):
            raise ValueError("tutor_response_invalid")
        try:
            return TutorResponsePayload.model_validate(payload)
        except ValidationError as exc:
            raise ValueError("tutor_response_invalid") from exc

    async def answer_question(
        self,
        *,
        pack_manifest: dict[str, Any],
        step: dict[str, Any],
        question: str,
    ) -> TutorQueryResponse:
        lesson_context = {
            "subject": pack_manifest.get("subject"),
            "grade": pack_manifest.get("grade"),
            "term": pack_manifest.get("term"),
            "week": pack_manifest.get("week"),
            "topic": pack_manifest.get("topic"),
            "subtopic": pack_manifest.get("subtopic"),
            "objectives": pack_manifest.get("objectives") or [],
        }
        step_context = {
            "step_id": step.get("step_id"),
            "type": step.get("type"),
            "title": step.get("title"),
            "estimated_minutes": step.get("estimated_minutes"),
        }
        items = step.get("items", [])
        items_context = [
            {
                "item_id": item.get("item_id"),
                "type": item.get("type"),
                "content": item.get("content"),
                "answer": item.get("answer"),
                "hints": item.get("hints"),
            }
            for item in items
        ]

        with dspy.settings.context(lm=self.lm):
            result = await self.module.acall(
                lesson_context=json.dumps(lesson_context, indent=2),
                step_context=json.dumps(step_context, indent=2),
                items_context=json.dumps(items_context, indent=2),
                question=question,
                schema_hint=self._schema_hint(),
            )

        payload = self._parse_payload(result.response_json)
        item_ids = {item.get("item_id") for item in items if item.get("item_id")}
        citations = [citation for citation in payload.citations if citation in item_ids]

        return TutorQueryResponse(
            answer=payload.answer,
            citations=citations,
            refusal=payload.refusal,
            reason=payload.reason,
            metadata={"step_id": step.get("step_id"), "step_type": step.get("type")},
        )
