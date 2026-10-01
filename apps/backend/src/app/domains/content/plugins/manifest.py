"""``plugin.json``: the portable manifest of an Agent Plugins 1.0.0 package."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

from app.domains.content.plugins.problems import Problem

MANIFEST = "plugin.json"
PLUGIN_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"
#: The reverse-domain namespace, and the directory, that hold this app's own plugin data.
NAMESPACE = "com.tosinamuda.lpcg"
_NAME = re.compile(r"^(?!.*(?:--|\.\.))[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$")
_NAME_LIMIT = 64
_FIELDS = frozenset(
    {
        "$schema",
        "name",
        "version",
        "description",
        "author",
        "homepage",
        "repository",
        "license",
        "keywords",
        "extensions",
    }
)


@dataclass(frozen=True)
class PluginManifest:
    name: str
    version: str
    description: str


def _named(record: dict[str, object]) -> list[Problem]:
    name = record.get("name")
    if not isinstance(name, str) or not _NAME.match(name) or len(name) > _NAME_LIMIT:
        return [
            Problem(
                MANIFEST,
                f"name is 1 to {_NAME_LIMIT} lowercase letters, digits, hyphens, periods: {name!r}",
            )
        ]
    return []


def _checked(record: dict[str, object]) -> list[Problem]:
    problems = _named(record)
    if record.get("$schema") != PLUGIN_SCHEMA:
        problems.append(Problem(MANIFEST, f"$schema is {PLUGIN_SCHEMA}"))
    problems += [
        Problem(
            MANIFEST, f"{field} is not a field of Agent Plugins 1.0.0; put app data in extensions"
        )
        for field in sorted(set(record) - _FIELDS)
    ]
    extensions = record.get("extensions", {})
    if not isinstance(extensions, dict):
        problems.append(Problem(MANIFEST, "extensions is an object keyed by reverse-domain name"))
    return problems


def read_manifest(folder: Path) -> tuple[PluginManifest | None, list[Problem]]:
    """The manifest in ``folder``, and everything wrong with it."""
    path = folder / MANIFEST
    if not path.is_file():
        return None, [Problem(MANIFEST, f"add {MANIFEST} at the plugin root")]
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as error:
        return None, [Problem(MANIFEST, f"is not valid JSON: {error}")]
    if not isinstance(record, dict):
        return None, [Problem(MANIFEST, "is a JSON object")]
    problems = _checked(record)
    if problems:
        return None, problems
    return PluginManifest(
        name=record["name"],
        version=str(record.get("version", "")),
        description=str(record.get("description", "")),
    ), []
