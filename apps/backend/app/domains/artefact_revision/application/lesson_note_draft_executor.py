"""Revise a lesson-note draft in place from the teacher's instruction.

The revised draft goes back to pending with its version bumped, so an approval of the
text the teacher saw before this turn is refused rather than applied to text they never
read.
"""

from __future__ import annotations

from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.executor import RevisionExecutionOutcome
from app.domains.artefact_revision.application.highlight import format_highlight
from app.domains.artefacts.core.application.specifications import MaterialSpecifications
from app.domains.artefacts.core.domain.specification import ArtefactSpec, MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactReviewStatus, ArtefactType
from app.domains.artefacts.lesson_note_draft.application.store import LessonNoteDrafts
from app.domains.artefacts.lesson_note_draft.domain.note import (
    LessonNoteDraft,
    NoteStep,
    NoteStepDraft,
)
from app.domains.artefacts.specifications.seed import seed_specification
from app.shared.json_types import JsonObject
from app.shared.readers import reader_for


class LessonNoteReviser(Protocol):
    """Applies one instruction to the whole note."""

    async def revise(
        self,
        *,
        brief: ArtefactSpec,
        current_parts: list[NoteStep],
        highlighted_part: str,
        instruction: str,
    ) -> tuple[list[NoteStepDraft], str]: ...


class LessonNoteDraftRevisionExecutor:
    """The revision conversation's executor for lesson-note drafts."""

    artefact_type = ArtefactType.LESSON_NOTE_DRAFT.value

    def __init__(
        self,
        drafts: LessonNoteDrafts,
        reviser: LessonNoteReviser,
        specifications: MaterialSpecifications | None = None,
    ) -> None:
        self._drafts = drafts
        self._reviser = reviser
        self._specifications = specifications

    async def _specification(
        self, db: AsyncSession, refs: JsonObject | None
    ) -> MaterialSpecification:
        """The revision the draft was generated against, so a revision keeps its brief."""
        kind = ArtefactType.LESSON_NOTE_DRAFT
        recorded = (refs or {}).get("specification")
        revision = recorded.get("revision") if isinstance(recorded, dict) else None
        if self._specifications is None or not isinstance(revision, int):
            return seed_specification(kind)
        return await self._specifications.revision(db, kind, revision)

    async def current_artefact(
        self, *, db: AsyncSession, subject_id: str
    ) -> tuple[str | None, JsonObject | None]:
        draft = await self._drafts.get(db, subject_id)
        if draft is None:
            return None, None
        return draft.artefact_id, draft.manifest

    async def revise(
        self,
        *,
        db: AsyncSession,
        subject_id: str,
        thread_id: str,
        instruction: str,
        highlight: JsonObject | None,
        conversation_summary: str,
    ) -> RevisionExecutionOutcome:
        draft = await self._drafts.get(db, subject_id)
        if draft is None:
            raise LookupError("artefact_not_found")
        note = LessonNoteDraft.model_validate(draft.manifest)
        brief = (await self._specification(db, draft.artefact_refs)).brief(reader_for(note.grade))
        parts, change_summary = await self._reviser.revise(
            brief=brief,
            current_parts=note.steps,
            highlighted_part=format_highlight(highlight, ("step_id",)),
            instruction=instruction,
        )
        if len(parts) != len(note.steps):
            raise ValueError("revision_changed_the_number_of_parts")
        revised = note.model_copy(
            update={
                "steps": [
                    NoteStep(
                        **part.model_dump(),
                        step_id=step.step_id,
                        lesson_objective_id=step.lesson_objective_id,
                        objective_text=step.objective_text,
                    )
                    for step, part in zip(note.steps, parts, strict=True)
                ]
            }
        )
        manifest = revised.model_dump(mode="json")
        locked = await self._drafts.get_for_update(db, draft.artefact_id)
        target = locked if locked is not None else draft
        target.manifest = manifest
        target.review_status = ArtefactReviewStatus.PENDING
        target.version = target.version + 1
        return RevisionExecutionOutcome(
            base_version_id=draft.artefact_id,
            result_version_id=draft.artefact_id,
            session_plan=manifest,
            change_summary=change_summary,
            validation_passed=True,
        )
