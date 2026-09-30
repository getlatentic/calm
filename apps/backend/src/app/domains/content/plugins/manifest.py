"""``plugin.json``: the portable manifest of an Agent Plugins 1.0.0 package."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.domains.content.plugins.problems import Problem
from app.domains.content.plugins.standard import breaks_the_standard

MANIFEST = "plugin.json"
#: The reverse-domain namespace under ``extensions`` that holds this app's own plugin data.
NAMESPACE = "com.tosinamuda.lpcg"


@dataclass(frozen=True)
class PluginManifest:
    name: str
    version: str
    description: str
    #: The file, from ``extensions.com.tosinamuda.lpcg.artefact``, that says what the plugin adds.
    artefact: str

    @property
    def artefact_file(self) -> str:
        """The artefact file's path in the plugin, as problems name it."""
        return self.artefact.removeprefix("./")


def _artefact_path(folder: Path, ours: object) -> tuple[str | None, list[Problem]]:
    """The artefact file the manifest's extension names, or what is wrong with the naming."""
    where = f"extensions.{NAMESPACE}"
    fields = {str(key): value for key, value in ours.items()} if isinstance(ours, dict) else {}
    path = fields.get("artefact")
    problems = [
        Problem(MANIFEST, f"{where}.{key} is not a field here")
        for key in sorted(set(fields) - {"artefact"})
    ]
    if not isinstance(path, str) or not path.startswith("./"):
        problems.append(
            Problem(MANIFEST, f"{where}.artefact names the artefact file, as ./path in the plugin")
        )
    elif not (folder / path).resolve().is_relative_to(folder.resolve()):
        problems.append(Problem(MANIFEST, f"{where}.artefact stays inside the plugin: {path!r}"))
    return (None if problems else str(path)), problems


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
    artefact, problems = _artefact_path(folder, record.get("extensions", {}).get(NAMESPACE))
    if artefact is None:
        return None, problems
    return PluginManifest(
        name=record["name"],
        version=str(record.get("version", "")),
        description=str(record.get("description", "")),
        artefact=artefact,
    ), []
