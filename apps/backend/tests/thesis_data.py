"""Tests that read the researcher's private originals, which only the thesis folder holds."""

from __future__ import annotations

import pytest

from experiments.thesis_folder import SETTING

#: Marks one test that reads the private originals: it skips on a machine with no thesis folder.
requires_thesis_folder = pytest.mark.skipif(
    not SETTING.is_file(),
    reason=f"reads the private originals in the thesis folder, which {SETTING} names",
)
