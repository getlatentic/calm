"""A researcher makes a new material's plugin folder from a shell, with every field marked."""

from __future__ import annotations

from pathlib import Path

import pytest

from calm.cli import main
from calm.plugins.problems import errors_in
from calm.plugins.reader import read_plugins
from calm.plugins.scaffold import ScaffoldError, placeholder, write_plugin


def test_a_new_plugin_with_placeholders_reads_whole(tmp_path: Path) -> None:
    write_plugin(tmp_path / "concept-maps", placeholder("concept-maps"))

    plugins, problems = read_plugins(tmp_path / "concept-maps")

    assert errors_in(problems) == []
    assert [plugin.name for plugin in plugins] == ["concept-maps"]


def test_a_plugin_is_never_written_over_another(tmp_path: Path) -> None:
    (tmp_path / "taken.txt").write_text("mine", encoding="utf-8")

    with pytest.raises(ScaffoldError, match="not empty"):
        write_plugin(tmp_path, placeholder("concept-maps"))


def test_a_name_that_cannot_be_a_type_is_refused() -> None:
    with pytest.raises(ScaffoldError, match="lowercase words"):
        placeholder("Concept_Maps")


def test_the_command_writes_a_plugin_that_then_validates(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    folder = tmp_path / "concept-maps"

    assert main(["plugin", "new", "concept-maps", "--into", str(folder)]) == 0
    assert main(["plugin", "validate", str(folder)]) == 0
    assert "ready to install" in capsys.readouterr().out
