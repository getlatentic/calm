"""What a plugin's own check scripts find in a draft, run when the draft is looked over."""

from __future__ import annotations

import fnmatch
from collections.abc import Awaitable, Callable, Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content_engine.application.content_destination import Check
from app.domains.content_engine.application.drafting_ports import Lessons
from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject, JsonValue

#: A skill of the plugin checks a draft with the script at this path in its folder.
CHECK_SCRIPT = "skills/*/scripts/check.py"

#: Runs one script of a plugin with the plugin's files and what it reads; returns its faults.
ScriptRunner = Callable[[Mapping[str, str], str, JsonObject], Awaitable[list[str]]]


async def _source(db: AsyncSession, lessons: Lessons, plan_version_id: str) -> JsonObject:
    """What the lesson holds that a draft must agree with: its approved note and objectives."""
    plan = await lessons.plan(db, plan_version_id)
    by_step: dict[str, JsonValue] = {
        objective.lesson_objective_id: objective.objective_text or ""
        for objective in (plan.lesson_plan_objectives if plan else [])
    }
    return {
        "note": dict(await lessons.approved_note_sections(db, plan_version_id)),
        "objectives": [text for text in by_step.values() if text],
        "objectives_by_step": by_step,
    }


def plugin_script_check(catalogue: ContentCatalogue, lessons: Lessons, run: ScriptRunner) -> Check:
    """A check that runs the check scripts of the plugin that made the draft's type.

    Each is ``skills/*/scripts/check.py`` in the plugin's folder.

    A script reads ``{"draft": {"type", "sections"}, "source": {"note", "objectives",
    "objectives_by_step"} | null}`` as JSON and writes a JSON list of faults. A type with no
    such script has no faults.
    """

    async def check(db: AsyncSession, draft: Draft) -> list[str]:
        plugin = await catalogue.plugin_files(db, draft.type, draft.spec_revision)
        scripts = (
            sorted(path for path in plugin.files if fnmatch.fnmatchcase(path, CHECK_SCRIPT))
            if plugin is not None
            else []
        )
        if plugin is None or not scripts:
            return []
        source = (
            await _source(db, lessons, draft.plan_version_id)
            if draft.plan_version_id is not None
            else None
        )
        payload: JsonObject = {
            "draft": {"type": draft.type, "sections": draft.sections()},
            "source": source,
        }
        return [fault for script in scripts for fault in await run(plugin.files, script, payload)]

    return check
