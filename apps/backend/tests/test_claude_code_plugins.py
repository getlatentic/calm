"""The plugins load in Claude Code: each has a manifest that says what its portable one says."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from app.domains.content.plugins.reader import read_plugin

ROOT = Path(__file__).resolve().parents[3]
MARKETPLACE = ROOT / ".claude-plugin/marketplace.json"
CODEX_MARKETPLACE = ROOT / ".agents/plugins/marketplace.json"
CONNECTION = "lpcg"


def _json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _listed() -> list[tuple[str, Path]]:
    return [(entry["name"], ROOT / entry["source"]) for entry in _json(MARKETPLACE)["plugins"]]


def test_claude_code_lists_the_plugins_codex_lists() -> None:
    codex = {entry["name"] for entry in _json(CODEX_MARKETPLACE)["plugins"]}

    assert {name for name, _ in _listed()} == codex


@pytest.mark.parametrize(("name", "folder"), _listed())
def test_a_listed_plugin_says_in_claude_code_what_it_says_in_its_portable_manifest(
    name: str, folder: Path
) -> None:
    claude = _json(folder / ".claude-plugin/plugin.json")
    portable = _json(folder / "plugin.json")

    assert claude["name"] == name == portable["name"]
    assert (claude["version"], claude["description"]) == (
        portable["version"],
        portable["description"],
    )
    assert list(folder.glob("skills/*/SKILL.md"))


@pytest.mark.parametrize(
    ("name", "folder"), [entry for entry in _listed() if entry[0] != CONNECTION]
)
def test_a_type_plugin_depends_on_the_plugin_that_holds_the_connection(
    name: str, folder: Path
) -> None:
    assert _json(folder / ".claude-plugin/plugin.json")["dependencies"] == [CONNECTION]
    assert not (folder / ".mcp.json").exists()


def test_the_connection_reaches_the_apps_server_with_the_access_code_from_the_environment() -> None:
    folder = dict(_listed())[CONNECTION]
    servers = _json(folder / ".mcp.json")["mcpServers"]

    assert list(servers) == [CONNECTION]
    server = servers[CONNECTION]
    assert server["type"] == "http"
    assert server["url"].endswith("/api/mcp}")
    assert server["headers"] == {"Authorization": "Bearer ${LPCG_ACCESS_CODE}"}


def test_the_files_claude_code_reads_do_not_change_what_the_app_reads_of_a_plugin() -> None:
    plugin, problems = read_plugin(ROOT / "plugins/slide-deck")

    assert problems == []
    assert plugin is not None
    assert plugin.definition is not None
    assert plugin.definition.slug == "slide-deck"
