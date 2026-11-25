"""Answers about one section of a guest's note, by the tutor that answers students."""

from __future__ import annotations

from calm.json_types import JsonObject

from app.domains.self_study.application.types import TutorReply
from app.domains.tutor.services.tutor_answer_service import TutorAnswerService
from app.shared.review_pack_view import ReviewPackManifestView, ReviewPackStepView


class SectionTutor:
    def __init__(self, service: TutorAnswerService) -> None:
        self._service = service

    async def answer(self, *, manifest: JsonObject, step: JsonObject, question: str) -> TutorReply:
        response = await self._service.answer_question(
            review_pack=ReviewPackManifestView.model_validate(manifest),
            step=ReviewPackStepView.model_validate(step),
            question=question,
        )
        return TutorReply(answer=response.answer, refused=response.refusal)
