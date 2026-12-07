"""No tracked file points at the private notes folder.

The private folder is ignored by git, so a clone has none of it. A tracked file that names
it, or the backlog inside it, breaks for everyone except the author.
"""

from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

pytestmark = pytest.mark.architecture

REPO_ROOT = Path(__file__).resolve().parents[3]
PRIVATE_PATH = r"\.internal/|`\.internal`|backlog\.yaml"
THIS_FILE = ":!apps/backend/tests/test_no_private_references.py"


def test_no_tracked_file_names_the_private_notes_folder() -> None:
    found = subprocess.run(
        ["git", "grep", "-I", "-n", "-E", PRIVATE_PATH, "--", ".", ":!.gitignore", THIS_FILE],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        timeout=60,
        check=False,
    )
    assert found.returncode in (0, 1), found.stderr
    assert found.stdout == "", f"tracked files name private notes:\n{found.stdout}"
