"""A finished draft stored by the saving tool its spec names."""

from __future__ import annotations

from calm.drafts.draft import Draft, DraftError
from calm.json_types import JsonObject
from calm.specification.mcp_refs import McpServerRef
from calm.specification.specification import ContentSpecification
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.application.plugin_tools import ToolAnswerError, ToolCaller
from app.domains.content_engine.infrastructure.tool_calls import ToolCallError


class ToolDestination:
    """Calls the tool with the draft's ID; what the tool refuses goes back to the writer."""

    def __init__(self, call: ToolCaller, ref: McpServerRef, tool: str) -> None:
        self._call = call
        self._ref = ref
        self._tool = tool

    async def preview(self, db: AsyncSession, draft: Draft) -> JsonObject:
        preview = (await self._answer({"draft_id": draft.draft_id, "preview": True})).get("preview")
        if not isinstance(preview, dict):
            raise ToolAnswerError(f'{self._tool} answers {{"preview": {{...}}}} when previewing')
        return {str(key): value for key, value in preview.items()}

    async def save(
        self, db: AsyncSession, draft: Draft, spec: ContentSpecification, generator: JsonObject
    ) -> str:
        saved = (await self._answer({"draft_id": draft.draft_id, "generator": generator})).get(
            "saved_as"
        )
        if not isinstance(saved, str) or not saved:
            raise ToolAnswerError(f'{self._tool} answers {{"saved_as": "..."}} when it saves')
        return saved

    async def _answer(self, arguments: JsonObject) -> JsonObject:
        try:
            return await self._call(self._ref, self._tool, arguments)
        except ToolCallError as error:
            raise DraftError(error.refusal) from error
