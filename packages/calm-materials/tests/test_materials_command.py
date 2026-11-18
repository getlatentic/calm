"""A researcher checks a draft from a shell with the checks its type's shipped plugin lists."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from calm_materials.cli import checks_for, main


def _draft(tmp_path: Path, type_slug: str, part: dict[str, object]) -> Path:
    path = tmp_path / "draft.json"
    sections = [{"unit_id": "s1", "label": "s1", "part": part}]
    path.write_text(json.dumps({"type": type_slug, "sections": sections}), encoding="utf-8")
    return path


def test_a_type_is_checked_by_the_checks_its_shipped_plugins_list() -> None:
    assert checks_for("revision-note") == ["check_revision_note"]
    assert checks_for("class-test") == ["check_class_test"]
    assert checks_for("no-such-type") == []


def test_a_draft_with_faults_prints_them_and_fails(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    draft = _draft(tmp_path, "revision-note", {"explanation": "Short."})

    assert main(["check", str(draft)]) == 1
    assert "the explanation holds 6 characters" in capsys.readouterr().out


def test_a_type_no_shipped_plugin_checks_is_refused(tmp_path: Path) -> None:
    assert main(["check", str(_draft(tmp_path, "no-such-type", {}))]) == 2
