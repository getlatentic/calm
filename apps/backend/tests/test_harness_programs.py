"""An agent's program starts without cmd.exe, even where npm installed it as a .cmd launcher."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.domains.content_engine.infrastructure.harness import programs
from app.domains.content_engine.infrastructure.harness.programs import (
    ProgramNotFoundError,
    resolved,
)

_HEAD = (
    "@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\n"
    "SETLOCAL\r\nCALL :find_dp0\r\n"
)


def _script_launcher(target: str) -> str:
    """What npm's cmd-shim writes for a package whose bin is a node script."""
    return (
        _HEAD
        + "\r\n"
        + 'IF EXIST "%dp0%\\node.exe" (\r\n'
        + '  SET "_prog=%dp0%\\node.exe"\r\n'
        + ") ELSE (\r\n"
        + '  SET "_prog=node"\r\n'
        + "  SET PATHEXT=%PATHEXT:;.JS;=;%\r\n"
        + ")\r\n\r\n"
        + "endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "
        + f'"%_prog%"  "%dp0%\\{target}" %*\r\n'
    )


def _binary_launcher(target: str) -> str:
    """What npm's cmd-shim writes for a package whose bin is a program of its own."""
    return f'{_HEAD}"%dp0%\\{target}"  %*\r\n'


def _found_at(monkeypatch: pytest.MonkeyPatch, found: dict[str, str]) -> None:
    monkeypatch.setattr(programs.shutil, "which", lambda name, path=None: found.get(name))


def test_a_program_on_the_path_is_started_by_its_full_path(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _found_at(monkeypatch, {"opencode": "/opt/tools/opencode"})

    assert resolved(("opencode", "serve", "--port", "0")) == [
        "/opt/tools/opencode",
        "serve",
        "--port",
        "0",
    ]


def test_an_npm_script_runs_with_node_so_cmd_never_reads_the_prompt(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    launcher = tmp_path / "pi.cmd"
    target = "node_modules\\@earendil-works\\pi-coding-agent\\dist\\bundle\\cli.js"
    launcher.write_text(_script_launcher(target), encoding="utf-8")
    _found_at(monkeypatch, {"pi": str(launcher), "node": "C:/node/node.exe"})

    command = resolved(("pi", "--system-prompt", "a & b | c %PATH%"))

    script = tmp_path / "node_modules" / "@earendil-works" / "pi-coding-agent" / "dist"
    assert command == [
        "C:/node/node.exe",
        str(script / "bundle" / "cli.js"),
        "--system-prompt",
        "a & b | c %PATH%",
    ]


def test_the_node_beside_the_launcher_is_used_when_npm_put_one_there(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    launcher = tmp_path / "dsh.cmd"
    launcher.write_text(_script_launcher("node_modules\\dsh\\lib\\bin.js"), encoding="utf-8")
    (tmp_path / "node.exe").write_bytes(b"")
    _found_at(monkeypatch, {"dsh": str(launcher), "node": "C:/elsewhere/node.exe"})

    assert resolved(("dsh",))[0] == str(tmp_path / "node.exe")


def test_an_npm_binary_is_run_directly(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    launcher = tmp_path / "tool.cmd"
    launcher.write_text(_binary_launcher("node_modules\\tool\\bin\\tool.exe"), encoding="utf-8")
    _found_at(monkeypatch, {"tool": str(launcher)})

    assert resolved(("tool", "--version")) == [
        str(tmp_path / "node_modules" / "tool" / "bin" / "tool.exe"),
        "--version",
    ]


def test_a_cmd_file_npm_did_not_write_is_refused(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    launcher = tmp_path / "pi.cmd"
    launcher.write_text("@echo off\r\nnode cli.js %*\r\n", encoding="utf-8")
    _found_at(monkeypatch, {"pi": str(launcher)})

    with pytest.raises(ProgramNotFoundError, match="not a launcher that npm wrote"):
        resolved(("pi",))


def test_a_missing_program_is_a_file_not_found_error(monkeypatch: pytest.MonkeyPatch) -> None:
    _found_at(monkeypatch, {})

    with pytest.raises(FileNotFoundError):
        resolved(("dsh", "--version"))


def test_the_path_the_program_runs_with_is_the_one_searched(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    searched: list[str | None] = []

    def which(name: str, path: str | None = None) -> str:
        searched.append(path)
        return f"/bin/{name}"

    monkeypatch.setattr(programs.shutil, "which", which)

    resolved(("opencode",), {"PATH": "/opt/tools/opencode-2.4.4"})

    assert searched == ["/opt/tools/opencode-2.4.4"]
