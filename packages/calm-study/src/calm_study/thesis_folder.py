"""Where the researcher's private thesis folder is on this machine.

The research tools that read the private originals (the study record, the transcripts, the
report workbook and the dissertation's cross-references) find them under this folder. Its
location is set once per machine, in ``~/.config/lpcg/thesis-folder``: one line naming the
folder. It is not in the repository, so no checkout names a personal path, and every checkout
and worktree on the machine reads the same setting.
"""

from __future__ import annotations

from pathlib import Path

SETTING = Path.home() / ".config/lpcg/thesis-folder"


def thesis_folder(setting: Path = SETTING) -> Path:
    """The thesis folder the setting names; a refusal that says how to set it otherwise."""
    if not setting.is_file():
        raise SystemExit(f"the thesis folder is not set: write its path, on one line, to {setting}")
    folder = Path(setting.read_text(encoding="utf-8").strip()).expanduser()
    if not folder.is_dir():
        raise SystemExit(f"{setting} names {folder}, which is not a folder on this machine")
    return folder
