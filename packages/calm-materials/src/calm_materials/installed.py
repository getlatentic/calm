"""The shipped plugins and their server, as the core finds installed materials."""

from __future__ import annotations

from calm.engine.materials import Materials

from calm_materials import SHIPPED_DIR
from calm_materials.server import materials_server


def materials() -> Materials:
    """Every shipped plugin's folder, and the server their checks and additions run on."""
    folders = tuple(sorted(path for path in SHIPPED_DIR.iterdir() if path.is_dir()))
    return Materials(plugins=folders, server=materials_server)
