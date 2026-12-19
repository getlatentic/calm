"""The OpenCode server's process: what it sees, how it is stopped, and what a failed start says."""

from __future__ import annotations

import asyncio
from pathlib import Path

import pytest

from app.domains.content_engine.infrastructure.harness import opencode_server
from app.domains.content_engine.infrastructure.harness.opencode_server import (
    Model,
    OpenCodeUnavailableError,
)
from app.domains.content_engine.infrastructure.harness.workspace import write_whole

pytestmark = pytest.mark.asyncio


class _FakeProcess:
    """Like ``asyncio.subprocess.Process``: waiting for it sets its return code."""

    def __init__(self, stdout: bytes, returncode: int | None, *, gone: bool, hangs: bool) -> None:
        self.stdout = asyncio.StreamReader()
        self.stdout.feed_data(stdout)
        self.stdout.feed_eof()
        self.returncode = returncode
        self.calls: list[str] = []
        self._gone = gone
        self._hangs = hangs
        self._killed = asyncio.Event()

    async def wait(self) -> int:
        if self._hangs:
            await self._killed.wait()
        self.returncode = -9 if self._killed.is_set() else 3
        return self.returncode

    def terminate(self) -> None:
        self.calls.append("terminate")
        if self._gone:
            raise ProcessLookupError

    def kill(self) -> None:
        self.calls.append("kill")
        self._killed.set()


def _process(
    stdout: bytes = b"",
    *,
    returncode: int | None = None,
    gone: bool = False,
    hangs: bool = False,
) -> _FakeProcess:
    return _FakeProcess(stdout, returncode, gone=gone, hangs=hangs)


async def test_the_server_sees_only_what_it_needs_of_the_apis_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DATABASE_URL", "mysql://user:secret@db/app")
    monkeypatch.setenv("SOME_OTHER_API_KEY", "sk-secret")
    monkeypatch.setenv("PATH", "/usr/bin")
    seen = opencode_server._environment(
        Path("/tmp/home"), {}, Model("m", "http://x", "k"), "password"
    )

    assert seen["PATH"] == "/usr/bin"
    assert "DATABASE_URL" not in seen and "SOME_OTHER_API_KEY" not in seen
    assert "sk-secret" not in "".join(seen.values())


async def test_stopping_a_server_that_is_already_gone_raises_nothing() -> None:
    exited = _process(returncode=0)
    vanished = _process(gone=True)

    await opencode_server._stopped(exited)  # type: ignore[arg-type]
    await opencode_server._stopped(vanished)  # type: ignore[arg-type]

    assert exited.calls == [] and vanished.calls == ["terminate"]


async def test_a_server_whose_stop_is_cancelled_is_killed() -> None:
    stuck = _process(hangs=True)
    stopping = asyncio.create_task(opencode_server._stopped(stuck))  # type: ignore[arg-type]
    await asyncio.sleep(0)

    stopping.cancel()
    with pytest.raises(asyncio.CancelledError):
        await stopping

    assert stuck.calls == ["terminate", "kill"]


async def test_a_server_that_exits_before_listening_says_what_it_wrote() -> None:
    crashed = _process(b"loading config\nerror: port in use\n")

    with pytest.raises(OpenCodeUnavailableError, match="exited with 3.*port in use"):
        await opencode_server._address(crashed)  # type: ignore[arg-type]


def test_a_kept_workspace_holds_only_this_releases_plugin(tmp_path: Path) -> None:
    plugins = tmp_path / ".opencode" / "plugins"
    (plugins / "an_old_name").mkdir(parents=True)
    (plugins / "opencode_v2_plugin.js").write_text("// an earlier release", encoding="utf-8")
    (plugins / "opencode_plugin.js").write_text("// stale copy", encoding="utf-8")
    outside = tmp_path / "outside"
    outside.mkdir()
    (outside / "kept.txt").write_text("not the workspace's", encoding="utf-8")
    (plugins / "a_link").symlink_to(outside, target_is_directory=True)

    opencode_server._write_plugin(tmp_path)

    assert sorted(entry.name for entry in plugins.iterdir()) == ["opencode_plugin.js"]
    assert (plugins / "opencode_plugin.js").read_bytes() == opencode_server._PLUGIN.read_bytes()
    assert (outside / "kept.txt").exists()


def test_a_symlink_in_the_plugins_place_is_replaced_not_written_through(tmp_path: Path) -> None:
    plugins = tmp_path / ".opencode" / "plugins"
    plugins.mkdir(parents=True)
    elsewhere = tmp_path / "elsewhere.js"
    elsewhere.write_text("// not the workspace's", encoding="utf-8")
    (plugins / "opencode_plugin.js").symlink_to(elsewhere)

    opencode_server._write_plugin(tmp_path)

    assert not (plugins / "opencode_plugin.js").is_symlink()
    assert elsewhere.read_text(encoding="utf-8") == "// not the workspace's"
    assert sorted(entry.name for entry in (tmp_path / ".opencode").iterdir()) == ["plugins"]


def test_a_write_that_fails_leaves_no_staged_file(tmp_path: Path) -> None:
    with pytest.raises(UnicodeEncodeError):
        write_whole(tmp_path / "SKILL.md", "lone \udc80 surrogate", staging=tmp_path)

    assert list(tmp_path.iterdir()) == []
