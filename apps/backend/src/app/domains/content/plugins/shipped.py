"""The plugins that ship with the app: the folders under the checkout's ``plugins/``.

A deploy installs and updates them, so the API leaves them alone: the app needs them, and a
change made through the API would be undone by the next deploy.
"""

from __future__ import annotations

import json
from pathlib import Path

from app.config import BACKEND_DIR

SHIPPED_DIR = BACKEND_DIR.parents[1] / "plugins"


def shipped_names() -> frozenset[str]:
    """The names of the plugins in ``SHIPPED_DIR``; none when the folder is missing."""
    if not SHIPPED_DIR.is_dir():
        return frozenset()
    return frozenset(
        name for folder in SHIPPED_DIR.iterdir() if (name := _name_of(folder)) is not None
    )


def _name_of(folder: Path) -> str | None:
    try:
        manifest = json.loads((folder / "plugin.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    name = manifest.get("name") if isinstance(manifest, dict) else None
    return name if isinstance(name, str) else None
