"""A stored draft checked against the rules of its type: what a plugin's check tool answers."""

from __future__ import annotations

from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.application.drafting_ports import Drafts, Lessons
from app.domains.content_engine.domain.draft import Draft, DraftError
from app.domains.content_engine.rules import Rule
from app.shared.json_types import JsonObject, JsonValue


class DraftReview:
    """Reads a draft and what its lesson holds, and applies the rule a tool names to them."""

    def __init__(self, drafts: Drafts, lessons: Lessons, rules: Mapping[str, Rule]) -> None:
        self._drafts = drafts
        self._lessons = lessons
        self._rules = rules

    @property
    def tools(self) -> list[str]:
        return sorted(self._rules)

    async def faults(
        self, db: AsyncSession, *, tool: str, draft_id: str, only_by: str | None
    ) -> list[str]:
        """The faults the tool's rule finds in the draft as it is stored.

        ``only_by`` names the one person whose draft it may read; ``None`` reads any draft.
        """
        rule = self._rules.get(tool)
        if rule is None:
            raise DraftError(f"there is no check {tool!r}")
        draft = await self._drafts.get(db, draft_id, for_update=False)
        if draft is None or (only_by is not None and draft.created_by != only_by):
            raise DraftError(f"there is no draft {draft_id!r} of yours")
        payload: JsonObject = {
            "draft": {"type": draft.type, "sections": draft.sections()},
            "source": await self._source(db, draft),
        }
        return rule(payload)

    async def _source(self, db: AsyncSession, draft: Draft) -> JsonObject | None:
        """What the lesson holds that a draft must agree with: its approved note and objectives."""
        if draft.plan_version_id is None:
            return None
        plan = await self._lessons.plan(db, draft.plan_version_id)
        by_step: dict[str, JsonValue] = {
            objective.lesson_objective_id: objective.objective_text or ""
            for objective in (plan.lesson_plan_objectives if plan else [])
        }
        return {
            "note": dict(await self._lessons.approved_note_sections(db, draft.plan_version_id)),
            "objectives": [text for text in by_step.values() if text],
            "objectives_by_step": by_step,
        }
