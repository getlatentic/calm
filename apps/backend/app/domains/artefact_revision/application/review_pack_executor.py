"""Study-pack revision executor: load the pack artefact, revise, re-materialise.

Bridges the generic revision thread to a personalised post-class review pack.
Unlike the lesson-plan executor there is no artefact versioning — a turn revises
the pack manifest **in place** (same ``artefact_id``) via the spec adapters
(``review_pack_manifest_to_sections`` -> revise -> ``sections_to_review_pack_manifest``)
and keeps ``review_status="pending"`` so the teacher still has to approve it. The
service records the ``RevisionTurn`` and commits.
"""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.executor import RevisionExecutionOutcome
from app.domains.artefact_revision.application.highlight import format_highlight
from app.domains.artefacts.core.domain.types import ArtefactReviewStatus, ArtefactScope
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

# Review-pack DSPy infrastructure is imported lazily inside the methods below:
# importing it at module load (the artefact_revision routes load at app boot)
# would initialize a language-model adapter during API composition. Deferring to
# request time keeps module import side-effect free.
if TYPE_CHECKING:
    from app.domains.artefacts.types.post_class_review_pack.application.request.schemas import (
        LessonContextForGeneration,
    )
    from app.domains.artefacts.types.post_class_review_pack.domain.section.schemas import (
        ReviewPackSection,
    )
    from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.revise_review_pack import (  # noqa: E501
        ReviewPackRevisionResult,
    )


class ReviewPackRevision(Protocol):
    """Apply one teacher instruction to the current review-pack sections."""

    async def revise(
        self,
        *,
        current_sections: list[ReviewPackSection],
        lesson_context: LessonContextForGeneration,
        highlighted_part: str,
        instruction: str,
        conversation_summary: str,
        correlation_id: str,
        thread_id: str,
    ) -> ReviewPackRevisionResult: ...


class ReviewPackArtefacts(Protocol):
    """Load the current review-pack artefact and lock it before mutation."""

    async def get_artefact(self, db: AsyncSession, artefact_id: str) -> Artefact | None: ...

    async def get_artefact_for_update(
        self, db: AsyncSession, artefact_id: str
    ) -> Artefact | None: ...


def _opt_str(value: object) -> str | None:
    return str(value) if isinstance(value, str) and value else None


def _lesson_context_from_manifest(
    manifest: JsonObject, sections: list[ReviewPackSection]
) -> LessonContextForGeneration:
    from app.domains.artefacts.types.post_class_review_pack.application.request.schemas import (
        LessonContextForGeneration,
    )

    raw_objectives = manifest.get("lesson_plan_objectives", [])
    objectives = [
        str(item.get("text") or item.get("objective_text") or "")
        for item in (raw_objectives if isinstance(raw_objectives, list) else [])
        if isinstance(item, dict)
    ]
    objectives = [text for text in objectives if text]
    if not objectives:
        objectives = [section.title for section in sections if section.title]
    return LessonContextForGeneration(
        subject=str(manifest.get("subject") or ""),
        grade_level=str(manifest.get("grade") or ""),
        topic=str(manifest.get("topic") or ""),
        subtopic=_opt_str(manifest.get("subtopic")),
        curriculum_scope=_opt_str(manifest.get("theme")),
        lesson_objectives=objectives or ["(objective unavailable)"],
    )


def _personalisation_bands(manifest: JsonObject) -> dict[str, str]:
    bands: dict[str, str] = {}
    steps = manifest.get("steps", [])
    for step in steps if isinstance(steps, list) else []:
        if not isinstance(step, dict):
            continue
        objective_id = step.get("lesson_objective_id")
        band = step.get("personalisation_band")
        if objective_id and band:
            bands[str(objective_id)] = str(band)
    return bands


def _created_at(manifest: JsonObject) -> datetime:
    raw = manifest.get("created_at")
    if isinstance(raw, str):
        try:
            return datetime.fromisoformat(raw)
        except ValueError:
            pass
    return utc_now()


class ReviewPackRevisionExecutor:
    """Revises a personalised review pack and rewrites its manifest in place."""

    artefact_type = "post_class_review_pack"

    def __init__(
        self,
        repository: ReviewPackArtefacts,
        reviser: ReviewPackRevision | None = None,
    ) -> None:
        if reviser is None:
            from app.domains.artefacts.types.post_class_review_pack.infrastructure.dspy.revise_review_pack import (  # noqa: E501
                ReviseReviewPack,
            )
            from app.infra.dspy_lm import build_dspy_lm

            reviser = ReviseReviewPack(lm=build_dspy_lm())
        self.reviser = reviser
        self.repository = repository

    async def _pack(self, db: AsyncSession, artefact_id: str) -> Artefact | None:
        """The artefact, only if it is a review pack: other kinds share the table."""
        artefact = await self.repository.get_artefact(db, artefact_id)
        if artefact is None or artefact.artefact_type != self.artefact_type:
            return None
        return artefact

    async def current_artefact(
        self,
        *,
        db: AsyncSession,
        subject_id: str,
    ) -> tuple[str | None, JsonObject | None]:
        """Return the current ``(artefact_id, manifest)`` for the subject id."""
        artefact = await self._pack(db, subject_id)
        if artefact is None:
            return None, None
        return artefact.artefact_id, artefact.manifest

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
        from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (  # noqa: E501  # noqa: E501
            review_pack_manifest_to_sections,
            sections_to_review_pack_manifest,
        )
        from app.domains.artefacts.types.post_class_review_pack.schemas import (
            PostClassReviewPack,
        )

        artefact = await self._pack(db, subject_id)
        if artefact is None:
            raise LookupError("artefact_not_found")

        manifest: JsonObject = artefact.manifest or {}
        sections = review_pack_manifest_to_sections(PostClassReviewPack.model_validate(manifest))
        lesson_context = _lesson_context_from_manifest(manifest, sections)
        raw_objectives = manifest.get("lesson_plan_objectives")
        lesson_plan_objectives = (
            [item for item in raw_objectives if isinstance(item, dict)]
            if isinstance(raw_objectives, list)
            else []
        )

        result = await self.reviser.revise(
            current_sections=sections,
            lesson_context=lesson_context,
            highlighted_part=format_highlight(
                highlight, ("step_id", "block_id", "lesson_objective_id")
            ),
            instruction=instruction,
            conversation_summary=conversation_summary,
            correlation_id=artefact.artefact_id,
            thread_id=thread_id,
        )

        new_manifest = sections_to_review_pack_manifest(
            sections=result.sections,
            artefact_id=artefact.artefact_id,
            plan_version_id=artefact.plan_version_id,
            scope=ArtefactScope(artefact.scope),
            lesson_context=lesson_context,
            created_at=_created_at(manifest),
            lesson_plan_objectives=lesson_plan_objectives,
            student_id=artefact.student_id,
            personalisation_bands=_personalisation_bands(manifest),
        )
        # Revise in place; a revised pack still needs teacher approval before the
        # student sees it (the service commits this mutation alongside the turn).
        # Re-read the row FOR UPDATE right before mutating (NOT during the slow generation
        # above) so the manifest+status rewrite serializes against a concurrent teacher
        # approve — otherwise the two blind read-modify-writes race (lost manifest / an
        # approval silently undone). populate_existing refreshes this loaded object.
        locked = await self.repository.get_artefact_for_update(db, artefact.artefact_id)
        target = locked if locked is not None else artefact
        target.manifest = new_manifest
        target.review_status = ArtefactReviewStatus.PENDING
        # Bump the optimistic-concurrency token: a teacher approve that carries the
        # pre-revise version is now rejected (409) instead of blessing this new manifest
        # they never reviewed.
        target.version = target.version + 1

        return RevisionExecutionOutcome(
            base_version_id=artefact.artefact_id,
            result_version_id=artefact.artefact_id,
            session_plan=new_manifest,
            change_summary=result.change_summary,
            validation_passed=True,
        )
