"""The command line that starts an agent's program, found on the PATH it runs with.

npm installs a program on Windows as a ``.cmd`` file. A ``.cmd`` file runs through ``cmd.exe``,
which reads ``&``, ``|`` and ``%`` in the arguments as commands, and pi's arguments carry the whole
system prompt. So a ``.cmd`` that npm wrote is not run: the file it starts is run directly, with
node when it is a script.
"""

from __future__ import annotations

import os
import re
import shutil
from collections.abc import Mapping, Sequence
from pathlib import Path

_TARGET = re.compile(r'"%dp0%\\([^"]+)"\s+%\*')
_INTERPRETER = re.compile(r'SET "_prog=([^"]+)"\r?\n\s*SET PATHEXT')


class ProgramNotFoundError(FileNotFoundError):
    """The program is not on the PATH, or its npm launcher names no script."""


def resolved(argv: Sequence[str], env: Mapping[str, str] | None = None) -> list[str]:
    """``argv`` with its program replaced by the command that starts it."""
    path = (os.environ if env is None else env).get("PATH")
    found = shutil.which(argv[0], path=path)
    if found is None:
        raise ProgramNotFoundError(argv[0])
    launcher = Path(found)
    if launcher.suffix.lower() not in {".cmd", ".bat"}:
        return [found, *argv[1:]]
    return [*_npm_command(launcher, path), *argv[1:]]


def _npm_command(launcher: Path, path: str | None) -> list[str]:
    text = launcher.read_text(encoding="utf-8", errors="replace")
    target = _TARGET.search(text)
    if target is None:
        raise ProgramNotFoundError(f"{launcher} is not a launcher that npm wrote")
    script = str(launcher.parent.joinpath(*target.group(1).split("\\")))
    interpreter = _INTERPRETER.search(text)
    if interpreter is None:
        return [script]
    if interpreter.group(1) != "node":
        raise ProgramNotFoundError(f"{launcher} runs {interpreter.group(1)}, not node")
    bundled = launcher.parent / "node.exe"
    node = str(bundled) if bundled.exists() else shutil.which("node", path=path)
    if node is None:
        raise ProgramNotFoundError("node")
    return [node, script]
