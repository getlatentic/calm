"""The engine runs the check scripts of the plugin that made a draft's type."""

from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.domain.plugins import PluginFiles
from app.domains.content.plugins.reader import read_plugin
from app.domains.content_engine.application.plugin_checks import plugin_script_check
from app.domains.content_engine.infrastructure.check_script import run_check_script
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView
from tests.slide_deck_support import slide

PLUGIN = Path(__file__).parents[3] / "plugins" / "slide-deck"
SCRIPT = "skills/writing-lesson-slides/scripts/check.py"


class _Catalogue:
    def __init__(self, files: Mapping[str, str] | None) -> None:
        self._files = files

    async def plugin_files(self, db: AsyncSession, slug: str, spec_revision: int) -> Any:
        if self._files is None:
            return None
        return PluginFiles(name="p", revision=1, files=dict(self._files))


class _Lessons:
    async def plan(self, db: AsyncSession, plan_version_id: str) -> SessionPlanView | None:
        objective = SimpleNamespace(
            lesson_objective_id="core", objective_text="Estimate a distance"
        )
        return SimpleNamespace(lesson_plan_objectives=[objective])  # type: ignore[return-value]

    async def approved_note_sections(
        self, db: AsyncSession, plan_version_id: str
    ) -> dict[str, str]:
        return {"core": "a note"}

    async def concluded(self, db: AsyncSession, plan_version_id: str) -> bool:
        return False


def _draft(plan_version_id: str | None = "LPV-1", notes: str | None = None) -> Any:
    shown = {**slide("A point"), **({} if notes is None else {"speaker_notes": notes})}
    return SimpleNamespace(
        type="slide-deck",
        spec_revision=1,
        plan_version_id=plan_version_id,
        sections=lambda: [{"unit_id": "core", "part": {"slides": [shown]}}],
    )


@pytest.mark.asyncio
async def test_each_check_script_of_the_plugin_reads_the_draft_and_what_the_lesson_holds() -> None:
    seen: list[tuple[str, JsonObject]] = []

    async def run(files: Mapping[str, str], script: str, payload: JsonObject) -> list[str]:
        seen.append((script, payload))
        return [f"fault of {script}"]

    files = {
        "skills/a/scripts/check.py": "",
        "skills/b/scripts/check.py": "",
        "skills/b/scripts/other.py": "",
        "skills/b/SKILL.md": "",
    }
    check = plugin_script_check(_Catalogue(files), _Lessons(), run)  # type: ignore[arg-type]

    faults = await check(None, _draft())  # type: ignore[arg-type]

    assert faults == ["fault of skills/a/scripts/check.py", "fault of skills/b/scripts/check.py"]
    payload = seen[0][1]
    assert payload["source"] == {
        "note": {"core": "a note"},
        "objectives": ["Estimate a distance"],
        "objectives_by_step": {"core": "Estimate a distance"},
    }
    assert payload["draft"] == {"type": "slide-deck", "sections": _draft().sections()}


@pytest.mark.asyncio
async def test_a_draft_not_made_from_a_lesson_is_sent_without_a_source() -> None:
    seen: list[JsonObject] = []

    async def run(files: Mapping[str, str], script: str, payload: JsonObject) -> list[str]:
        seen.append(payload)
        return []

    check = plugin_script_check(_Catalogue({SCRIPT: ""}), _Lessons(), run)  # type: ignore[arg-type]

    await check(None, _draft(plan_version_id=None))  # type: ignore[arg-type]

    assert seen[0]["source"] is None


@pytest.mark.asyncio
@pytest.mark.parametrize("files", [None, {"skills/a/SKILL.md": ""}])
async def test_a_type_without_a_plugin_or_without_a_check_script_has_no_faults(
    files: Mapping[str, str] | None,
) -> None:
    async def run(files: Mapping[str, str], script: str, payload: JsonObject) -> list[str]:
        raise AssertionError("no script to run")

    check = plugin_script_check(_Catalogue(files), _Lessons(), run)  # type: ignore[arg-type]

    assert await check(None, _draft()) == []  # type: ignore[arg-type]


@pytest.mark.asyncio
async def test_the_slide_deck_plugins_own_script_finds_the_faults_of_a_deck() -> None:
    plugin, problems = read_plugin(PLUGIN)
    assert plugin is not None and problems == []
    check = plugin_script_check(_Catalogue(plugin.files), _Lessons(), run_check_script)  # type: ignore[arg-type]

    faults = await check(None, _draft(notes=""))  # type: ignore[arg-type]

    assert faults == [
        "core: slide 1 needs speaker notes: what the teacher says and asks while it is up"
    ]
