"""The plugins that ship with the app: the folders of ``calm_materials.SHIPPED_DIR``.

A deploy installs and updates them, so the API leaves them alone: the app needs them, and a
change made through the API would be undone by the next deploy.
"""

from __future__ import annotations

import json
from pathlib import Path

from calm.json_objects import is_json_object
from calm.plugins.manifest import NAMESPACE
from calm_materials import SHIPPED_DIR


def shipped_names() -> frozenset[str]:
    """The names the plugins in ``SHIPPED_DIR`` install under; none when the folder is missing."""
    if not SHIPPED_DIR.is_dir():
        return frozenset()
    return frozenset(name for folder in SHIPPED_DIR.iterdir() for name in _names_in(folder))


def _json(path: Path) -> object:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def _names_in(folder: Path) -> list[str]:
    """What each artefact of the folder installs under: its ``name``, else the plugin's own."""
    manifest = _json(folder / "plugin.json")
    if not is_json_object(manifest):
        return []
    plugin = manifest.get("name")
    if not isinstance(plugin, str):
        return []
    extensions = manifest.get("extensions")
    ours = extensions.get(NAMESPACE) if is_json_object(extensions) else None
    paths = ours.get("artefacts") if is_json_object(ours) else None
    names: list[str] = []
    for path in paths if isinstance(paths, list) else []:
        artefact = _json(folder / str(path))
        given = artefact.get("name") if is_json_object(artefact) else None
        names.append(given if isinstance(given, str) else plugin)
    return names
