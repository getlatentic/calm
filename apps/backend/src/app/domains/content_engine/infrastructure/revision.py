"""Revise engine-built content in place from the teacher's feedback.

The content is reopened as a draft with its parts, the writer changes the parts the feedback
concerns, and the revised version goes back to pending review.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.executor import RevisionExecutionOutcome
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.errors import ContentError
from app.domains.content.domain.types import Engine as BuildEngine
from app.domains.content_engine.application.drafting_ports import ContentStore
from app.domains.content_engine.infrastructure.engine import (
    Engine,
    EngineIncompleteError,
    EngineRefusedError,
)
from app.domains.content_engine.infrastructure.writer import WriterStoppedError
from app.shared.json_types import JsonObject


def _feedback(instruction: str, highlight: JsonObject | None, conversation_summary: str) -> str:
    lines = [instruction]
    if highlight:
        lines.append(f"The teacher pointed at: {highlight}")
    if conversation_summary:
        lines.append(f"Earlier turns of this conversation:\n{conversation_summary}")
    return "\n\n".join(lines)


class EngineRevisionExecutor:
    """The revision executor for every engine type; the service falls back to it."""

    artefact_type = "engine"

    def __init__(self, engine: Engine, content: ContentStore, catalogue: ContentCatalogue) -> None:
        self._engine = engine
        self._content = content
        self._catalogue = catalogue

    async def current_artefact(
        self, *, db: AsyncSession, subject_id: str
    ) -> tuple[str | None, JsonObject | None]:
        stored = await self._content.get(db, subject_id)
        return (stored.content_id, stored.manifest) if stored is not None else (None, None)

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
        stored = await self._content.get(db, subject_id)
        if stored is None:
            raise LookupError("artefact_not_found")
        try:
            definition = await self._catalogue.type_of_kind(db, stored.kind)
        except ContentError as error:
            raise LookupError("artefact_not_found") from error
        if definition.engine is not BuildEngine.MCP:
            raise LookupError("artefact_not_found")
        try:
            built = await self._engine.build(
                type=definition.slug,
                plan_version_id=stored.plan_version_id,
                content_id=subject_id,
                feedback=_feedback(instruction, highlight, conversation_summary),
            )
        except EngineRefusedError as error:
            raise ValueError(str(error)) from error
        except (EngineIncompleteError, WriterStoppedError) as error:
            raise RuntimeError(str(error)) from error
        revised = await self._content.get(db, subject_id)
        return RevisionExecutionOutcome(
            base_version_id=subject_id,
            result_version_id=built.content_id,
            session_plan=revised.manifest if revised is not None else {},
            change_summary=built.summary,
            validation_passed=True,
        )
