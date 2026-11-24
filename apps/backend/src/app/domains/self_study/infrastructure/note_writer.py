"""A guest's note, written by the same service and personaliser as a student's note."""

from __future__ import annotations

from calm.json_types import JsonObject
from calm.revision_note.domain.section.schemas import ReviewPackSection
from calm.revision_note.errors import StudentPackGenerationError
from calm.revision_note.learner_state_input import LearnerInputs
from calm.revision_note.manifest_adapter import (
    section_to_review_pack_step,
    sections_to_review_pack_manifest,
)
from calm.specification.types import ArtefactScope
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (
    StudentPackGenerationService,
)
from app.domains.self_study.application.write_note import StepWritten
from app.domains.self_study.infrastructure.study_base import study_class_note
from app.shared.time import utc_now


class PersonalisedNoteWriter:
    def __init__(
        self, service: StudentPackGenerationService, sessions: async_sessionmaker[AsyncSession]
    ) -> None:
        self._service = service
        self._sessions = sessions

    async def write(
        self,
        *,
        plan_version_id: str,
        learner: LearnerInputs,
        focal_learner_id: str,
        on_step: StepWritten,
    ) -> JsonObject:
        # The lesson is read and its session closed before the first model call.
        async with self._sessions() as db:
            class_note = await study_class_note(db, plan_version_id)
            if class_note is None:
                raise StudentPackGenerationError("class_pack_not_approved")
            lesson = await self._service.lesson_from_class_pack(db, class_note)

        async def on_section(section: ReviewPackSection, index: int, total: int) -> None:
            step = section_to_review_pack_step(
                section, learner.bands.get(section.lesson_objective_id)
            )
            await on_step(step.model_dump(mode="json"), index, total)

        adapted = await self._service.adapt_note(
            lesson=lesson, learner=learner, focal_learner_id=focal_learner_id, on_section=on_section
        )
        return sections_to_review_pack_manifest(
            sections=adapted.generated.sections,
            artefact_id=f"self-study-{focal_learner_id}",
            plan_version_id=plan_version_id,
            scope=ArtefactScope.LEARNER_LEVEL,
            lesson_context=adapted.generated.request.lesson_context,
            created_at=utc_now(),
            personalisation_bands=learner.bands,
        )
