"""The materials installed beside the core: plugin folders, and the server their tools are on.

A package adds them under the ``calm.materials`` entry point group, naming a function that
returns its ``Materials``. The core finds them by the group, so it names no package of materials,
as WordPress names none of its plugins.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from importlib.metadata import entry_points
from pathlib import Path

from mcp.server import MCPServer

MATERIALS_GROUP = "calm.materials"


@dataclass(frozen=True)
class Materials:
    """One installed package's materials."""

    #: Each plugin's folder.
    plugins: tuple[Path, ...]
    #: The server that answers the tools its plugins name on their own server.
    server: Callable[[], MCPServer]


def installed_materials() -> list[Materials]:
    """Every installed package's materials, in the order of their entry points' names."""
    found: list[Materials] = []
    for entry in sorted(entry_points(group=MATERIALS_GROUP), key=lambda e: e.name):
        materials = entry.load()()
        if not isinstance(materials, Materials):
            raise TypeError(f"{entry.value} answers {type(materials).__name__}, not Materials")
        found.append(materials)
    return found
