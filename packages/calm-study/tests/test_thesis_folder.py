"""The thesis folder is named by one per-machine setting, and a missing one says how to set it."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from calm_study.thesis_folder import thesis_folder


def test_the_setting_names_the_folder(tmp_path: Path) -> None:
    folder = tmp_path / "Thesis"
    folder.mkdir()
    setting = tmp_path / "thesis-folder"
    setting.write_text(f"{folder}\n", encoding="utf-8")

    assert thesis_folder(setting) == folder


def test_a_missing_setting_says_where_to_write_it(tmp_path: Path) -> None:
    setting = tmp_path / "thesis-folder"

    with pytest.raises(SystemExit, match=re.escape(str(setting))):
        thesis_folder(setting)


def test_a_setting_naming_no_folder_is_refused(tmp_path: Path) -> None:
    setting = tmp_path / "thesis-folder"
    setting.write_text(str(tmp_path / "gone"), encoding="utf-8")

    with pytest.raises(SystemExit, match="not a folder"):
        thesis_folder(setting)
