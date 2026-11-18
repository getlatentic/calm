"""Every plugin that ships reads with the core's loader, with no errors."""

from __future__ import annotations

from pathlib import Path

import pytest
from calm.plugins.problems import errors_in
from calm.plugins.reader import read_plugins

from calm_materials import LIBRARY_DIR, SHIPPED_DIR
from calm_materials.additions import ADDERS
from calm_materials.checks import CHECKS

FOLDERS = sorted(path for root in (SHIPPED_DIR, LIBRARY_DIR) for path in root.iterdir())


@pytest.mark.parametrize("folder", FOLDERS, ids=lambda path: path.name)
def test_a_shipped_plugin_reads_whole(folder: Path) -> None:
    plugins, problems = read_plugins(folder)

    assert errors_in(problems) == []
    assert plugins


def test_every_material_check_is_listed_by_a_shipped_plugin() -> None:
    listed = {
        tool
        for folder in FOLDERS
        for plugin in read_plugins(folder)[0]
        for ref in plugin.spec.mcp
        for tool in (*ref.checks, *ref.adds)
    }

    assert {*CHECKS, *ADDERS} <= listed
