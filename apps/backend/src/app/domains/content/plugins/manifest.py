"""``plugin.json``: the portable manifest of an Agent Plugins 1.0.0 package."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.domains.content.plugins.problems import Problem
from app.domains.content.plugins.standard import breaks_the_standard

MANIFEST = "plugin.json"
#: The reverse-domain namespace, and the folder, that hold this app's own plugin data.
NAMESPACE = "com.tosinamuda.lpcg"


@dataclass(frozen=True)
class PluginManifest:
    name: str
    version: str
    description: str


def read_manifest(folder: Path) -> tuple[PluginManifest | None, list[Problem]]:
    """The manifest in ``folder``, and everything the standard's schema finds wrong with it."""
    path = folder / MANIFEST
    if not path.is_file():
        return None, [Problem(MANIFEST, f"add {MANIFEST} at the plugin root")]
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as error:
        return None, [Problem(MANIFEST, f"is not valid JSON: {error}")]
    if problems := breaks_the_standard(MANIFEST, "plugin", record):
        return None, problems
    return PluginManifest(
        name=record["name"],
        version=str(record.get("version", "")),
        description=str(record.get("description", "")),
    ), []
