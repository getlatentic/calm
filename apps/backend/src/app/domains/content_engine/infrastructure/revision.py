"""Revise engine-built content in place from the teacher's feedback.

The content is reopened as a draft with its parts, the writer changes the parts the feedback
concerns, and the revised version goes back to pending review.
"""

from __future__ import annotations

from dataclasses import replace

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.executor import RevisionExecutionOutcome
from app.domains.artefact_revision.application.highlight import format_highlight
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.errors import ContentError
from app.domains.content.domain.types import Engine as BuildEngine
from app.domains.content_engine.application.drafting_ports import ContentStore
from app.domains.content_engine.infrastructure.engine import (
    Engine,
    EngineIncompleteError,
    EngineRefusedError,
    Request,
)
from app.domains.content_engine.infrastructure.live import (
    LiveConversations,
    Speaker,
    TooManyConversationsError,
)
from app.domains.content_engine.infrastructure.writer import WriterStoppedError
from app.shared.json_types import JsonObject

#: Where in engine content a teacher can point: a unit, and the path of a field in its part.
_ANCHORS = ("unit_id", "path")


def _feedback(instruction: str, highlight: JsonObject | None, conversation_summary: str) -> str:
    lines = [instruction]
    if pointed := format_highlight(highlight, _ANCHORS):
        lines.append(f"The teacher pointed at: {pointed}")
    if conversation_summary:
        lines.append(f"Earlier turns of this conversation:\n{conversation_summary}")
    return "\n\n".join(lines)


def _turn(
    chat: Speaker,
    first: bool,
    instruction: str,
    highlight: JsonObject | None,
    conversation_summary: str,
) -> str:
    """What a turn says: the earlier turns too, unless the writer already has them."""
    summary = conversation_summary if first or not chat.remembers else ""
    return _feedback(instruction, highlight, summary)


class EngineRevisionExecutor:
    """The revision executor for every engine type; the service falls back to it."""

    artefact_type = "engine"

    def __init__(
        self,
        engine: Engine,
        content: ContentStore,
        catalogue: ContentCatalogue,
        live: LiveConversations | None = None,
    ) -> None:
        """With ``live``, the writer is kept between a thread's turns, so each turn continues.

        Without it, each turn is a run of its own, told what the turns before it did.
        """
        self._engine = engine
        self._content = content
        self._catalogue = catalogue
        self._live = live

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
        request = Request(
            type=definition.slug, plan_version_id=stored.plan_version_id, content_id=subject_id
        )
        try:
            if self._live is None:
                told = _feedback(instruction, highlight, conversation_summary)
                built = await self._engine.build(replace(request, feedback=told))
            else:
                built = await self._live.say(
                    thread_id,
                    lambda: self._engine.converse(request),
                    lambda chat, first: _turn(
                        chat, first, instruction, highlight, conversation_summary
                    ),
                )
        except EngineRefusedError as error:
            raise ValueError(str(error)) from error
        except (EngineIncompleteError, WriterStoppedError, TooManyConversationsError) as error:
            raise RuntimeError(str(error)) from error
        return RevisionExecutionOutcome(
            base_version_id=subject_id,
            result_version_id=built.saved_as,
            session_plan=built.content,
            change_summary=built.summary,
            validation_passed=True,
        )
