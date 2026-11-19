"""The types a run from files drafts: the plugins' own, and the built-in types plugins implement."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from calm.drafts.draft import DraftError
from calm.engine.drafting.files import PluginTypes
from calm.plugins.content_types import Level
from calm.plugins.plugin import Plugin
from calm.plugins.reader import read_plugins
from calm.plugins.scaffold import placeholder, write_plugin


def _plugin(folder: Path, implements: str | None = None) -> Plugin:
    write_plugin(folder, placeholder("exit-ticket"))
    if implements is not None:
        artefact = next((folder / "com.getlatentic.calm").glob("*.json"))
        record = json.loads(artefact.read_text(encoding="utf-8"))
        for field in ("type", "label", "audience", "made_from_a_plan_version"):
            record.pop(field, None)
        record |= {"name": f"{implements}-writer", "implements": implements}
        artefact.write_text(json.dumps(record), encoding="utf-8")
    [plugin], problems = read_plugins(folder)
    assert problems == []
    return plugin


@pytest.mark.asyncio
async def test_a_plugin_that_implements_a_built_in_type_writes_to_that_types_kind(
    tmp_path: Path,
) -> None:
    types = PluginTypes([_plugin(tmp_path / "writer", implements="class-test")])

    definition = await types.type("class-test")
    spec = await types.drafting_spec("class-test", Level.CLASS, None)

    assert (definition.kind, spec.kind) == ("diagnostic", "diagnostic")
    assert await types.drafted_by_engine(definition)


@pytest.mark.asyncio
async def test_a_plugins_own_type_is_drafted_to_its_spec_and_records_the_plugin(
    tmp_path: Path,
) -> None:
    types = PluginTypes([_plugin(tmp_path / "ticket")])

    definition = await types.type("exit-ticket")
    spec = await types.drafting_spec("exit-ticket", Level.CLASS, None)

    assert await types.revision("exit-ticket", spec.revision) is spec
    provenance = await types.provenance(definition, spec.revision)
    assert provenance["ref"] == "exit-ticket"


@pytest.mark.asyncio
async def test_a_type_no_plugin_adds_is_refused_by_name(tmp_path: Path) -> None:
    types = PluginTypes([_plugin(tmp_path / "ticket")])

    with pytest.raises(DraftError, match="slide-deck"):
        await types.type("slide-deck")
