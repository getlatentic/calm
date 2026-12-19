"""One OpenCode server for one run of one agent, and the session it runs in.

Each run gets a server of its own, configured for it alone: the generator as its only model,
the relay as its only MCP server, and one agent whose prompt is the whole system prompt.
Its config and data live in a directory of its own, so nothing a developer has set up for
OpenCode (skills, instructions, other servers) reaches the model. The directory is removed with
the server, unless the run is kept: then it stays, and the next server started on it continues
the session.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import secrets
import shutil
import tempfile
from collections import deque
from collections.abc import AsyncGenerator, Generator, Sequence
from contextlib import asynccontextmanager, contextmanager, suppress
from dataclasses import dataclass
from pathlib import Path

import httpx
from calm.json_types import JsonObject

from app.config import BACKEND_DIR
from app.domains.content_engine.infrastructure.harness.opencode_agent_session import AgentSession
from app.domains.content_engine.infrastructure.harness.opencode_session import (
    ANSWER_TOOL,
    RUN_TIMEOUT_SECONDS,
    Model,
)
from app.domains.content_engine.infrastructure.harness.programs import resolved
from app.domains.content_engine.infrastructure.harness.workspace import (
    SKILLS_DIR,
    WorkspaceSkill,
    write_skills,
    write_whole,
)

#: The OpenCode release the adapter was traced on: a release binary of OpenCode 2.
OPENCODE_VERSION = "2.4.4"
#: What OpenCode installs on first use (the provider package, the prompt plugin's
#: dependencies) is kept here between runs. It is the adapter's own folder inside the app's
#: data folder, not the developer's OpenCode config or a home the API's user cannot write in,
#: and the run's config reaches OpenCode in its environment.
_CACHE = BACKEND_DIR / "var" / "opencode-cache"
_PLUGIN = Path(__file__).with_name("opencode_plugin.js")
#: Where OpenCode finds a plugin: the plugin keys of its config do not load one.
_PLUGIN_FOLDER = Path(".opencode") / "plugins"
#: The skills OpenCode ships with, which are not ones the run's type pins.
_BUILT_IN_SKILLS = ("opencode", "report")
_LISTENING = re.compile(rb"listening on (http://127\.0\.0\.1:\d+)")
_LOG = logging.getLogger(__name__)
#: What the server may see of the API's environment. The rest (database URLs, other keys) stays
#: out of a process that runs a model's tools; the run's own settings are added to these.
_PASSED_ENVIRONMENT = (
    "PATH",
    "LANG",
    "LC_ALL",
    "LC_CTYPE",
    "TZ",
    "TMPDIR",
    "SSL_CERT_FILE",
    "SSL_CERT_DIR",
    "REQUESTS_CA_BUNDLE",
    "NODE_EXTRA_CA_CERTS",
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "NO_PROXY",
    "http_proxy",
    "https_proxy",
    "no_proxy",
)
#: Server lines kept to explain a server that exits before it listens; and the longest line read.
_STARTUP_LINES = 20
_LINE_LIMIT = 1024 * 1024


class OpenCodeUnavailableError(RuntimeError):
    """OpenCode is missing, or is not a release the adapter was traced on.

    A failed job records ``detail``, the code the teacher's screen explains; the job's log keeps
    the message, which says what to install.
    """

    detail = "writer_unavailable"


@dataclass(frozen=True)
class Agent:
    """The one agent a server runs: its prompt, step limit, and the tools it may call."""

    prompt: str
    steps: int
    allowed: tuple[str, ...]
    temperature: float | None = None

    def config(self) -> JsonObject:
        """The agent's settings; ``read``, when allowed, reaches only skill files.

        The home of the run holds no skills of its own, so the workspace's are the only ones.
        OpenCode matches a read against the file's path in the workspace.
        """
        permission: JsonObject = {"*": "deny", **dict.fromkeys(self.allowed, "allow")}
        if "skill" in self.allowed:
            permission["skill"] = {"*": "allow", **dict.fromkeys(_BUILT_IN_SKILLS, "deny")}
        if "read" in self.allowed:
            permission["read"] = {"*": "deny", f"{SKILLS_DIR.as_posix()}/*": "allow"}
        agent: JsonObject = {"mode": "primary", "prompt": self.prompt, "steps": self.steps}
        agent["permission"] = permission
        if self.temperature is not None:
            agent["temperature"] = self.temperature
        return agent


#: How long one tool call may take; the second reader's check_parts reads every part of a draft.
MCP_CALL_TIMEOUT_MS = 10 * 60 * 1000

#: How long a server may take to stop before it is killed.
_STOP_SECONDS = 10

#: How long `opencode --version` may take.
_VERSION_SECONDS = 30


def config(
    model: Model,
    agent: Agent,
    mcp: JsonObject | None,
    forced_tool: str | None = None,
) -> JsonObject:
    """The whole configuration of a server for one run."""
    return {
        "$schema": "https://opencode.ai/config.json",
        "autoupdate": False,
        "share": "disabled",
        "snapshot": False,
        "model": f"engine/{model.id}",
        "provider": {"engine": model.provider(forced_tool)},
        "mcp": {"engine": mcp} if mcp else {},
        "agent": {"engine": agent.config()},
        "experimental": {"mcp_timeout": MCP_CALL_TIMEOUT_MS},
    }


def _environment(home: Path, settings: JsonObject, model: Model, password: str) -> dict[str, str]:
    """The server's environment; the server refuses requests that lack ``password``."""
    return _passed_environment() | {
        "OPENCODE_SERVER_PASSWORD": password,
        "HOME": str(home),
        "XDG_CONFIG_HOME": str(_CACHE / "config"),
        "XDG_DATA_HOME": str(home / "data"),
        "XDG_STATE_HOME": str(home / "state"),
        "XDG_CACHE_HOME": str(_CACHE / "cache"),
        "npm_config_cache": str(_CACHE / "npm"),
        "OPENCODE_CONFIG_CONTENT": json.dumps(settings),
        "OPENCODE_DISABLE_CLAUDE_CODE": "1",
        "ENGINE_MODEL_KEY": model.key,
    }


def _passed_environment() -> dict[str, str]:
    return {name: os.environ[name] for name in _PASSED_ENVIRONMENT if name in os.environ}


async def _address(process: asyncio.subprocess.Process) -> str:
    """The URL the server reports it listens on."""
    if process.stdout is None:
        raise OpenCodeUnavailableError("opencode serve has no output to read")
    said: deque[str] = deque(maxlen=_STARTUP_LINES)
    while line := await process.stdout.readline():
        if found := _LISTENING.search(line):
            return found.group(1).decode()
        said.append(line.decode(errors="replace").rstrip())
    code = await process.wait()
    raise OpenCodeUnavailableError(f"opencode serve exited with {code}: {' | '.join(said)}")


async def _relay_output(process: asyncio.subprocess.Process) -> None:
    """Read what the server writes into the log, so a full pipe never blocks it."""
    if process.stdout is None:
        return
    while line := await process.stdout.readline():
        _LOG.debug("opencode: %s", line.decode(errors="replace").rstrip())


async def _stopped(process: asyncio.subprocess.Process) -> None:
    """Stop the server; kill it when it ignores the request to stop. One that is gone is left.

    It is killed too when the wait is cancelled, so a stopping app leaves no server behind.
    """
    if process.returncode is not None:
        return
    with suppress(ProcessLookupError):
        process.terminate()
    try:
        await asyncio.wait_for(process.wait(), timeout=_STOP_SECONDS)
    except TimeoutError:
        pass
    finally:
        if process.returncode is None:
            with suppress(ProcessLookupError):
                process.kill()
            await process.wait()


def _kept_in_cache() -> dict[str, str]:
    """Where OpenCode keeps its data when it only reports its version.

    It writes under the user's home even then, and the API's user has a home it cannot write
    in, so every folder it uses is in the adapter's cache.
    """
    return {
        "XDG_CONFIG_HOME": str(_CACHE / "config"),
        "XDG_DATA_HOME": str(_CACHE / "data"),
        "XDG_STATE_HOME": str(_CACHE / "state"),
        "XDG_CACHE_HOME": str(_CACHE / "cache"),
    }


async def check_version() -> None:
    """Refuse an ``opencode`` on the path that is not the release the adapter was traced on."""
    try:
        environment = _passed_environment() | _kept_in_cache()
        process = await asyncio.create_subprocess_exec(
            *resolved(("opencode", "--version"), environment),
            stdout=asyncio.subprocess.PIPE,
            env=environment,
        )
    except FileNotFoundError as error:
        raise OpenCodeUnavailableError(f"install OpenCode {OPENCODE_VERSION}") from error
    try:
        output, _ = await asyncio.wait_for(process.communicate(), timeout=_VERSION_SECONDS)
    except TimeoutError as error:
        with suppress(ProcessLookupError):
            process.kill()
        await process.wait()
        raise OpenCodeUnavailableError("opencode --version did not answer") from error
    reported = output.decode().strip()
    version = reported.removeprefix("opencode").strip().removeprefix("v")
    if version != OPENCODE_VERSION:
        raise OpenCodeUnavailableError(
            f"opencode {version} found; the adapter needs {OPENCODE_VERSION}"
        )


@contextmanager
def _folder(kept: Path | None) -> Generator[Path]:
    """The run's directory: ``kept`` if the run is kept, else one removed when the run ends."""
    if kept is None:
        with tempfile.TemporaryDirectory(prefix="engine-opencode-") as folder:
            yield Path(folder)
    else:
        kept.mkdir(parents=True, exist_ok=True)
        yield kept


def _write_plugin(workspace: Path) -> None:
    """Put the prompt plugin where OpenCode discovers it, as the only plugin there.

    OpenCode loads every file in that folder. A kept workspace may hold a plugin from an
    earlier release under another name, so anything else in the folder is removed. The
    plugin is written whole, so a server already loading it never reads a part.
    """
    folder = workspace / _PLUGIN_FOLDER
    folder.mkdir(parents=True, exist_ok=True)
    for entry in folder.iterdir():
        if entry.name == _PLUGIN.name:
            continue
        with suppress(FileNotFoundError):
            if entry.is_dir() and not entry.is_symlink():
                shutil.rmtree(entry)
            else:
                entry.unlink()
    plugin = _PLUGIN.read_text(encoding="utf-8")
    write_whole(folder / _PLUGIN.name, plugin, staging=workspace / _PLUGIN_FOLDER.parent)


@asynccontextmanager
async def served(
    model: Model,
    agent: Agent,
    *,
    mcp: JsonObject | None = None,
    env: dict[str, str] | None = None,
    skills: Sequence[WorkspaceSkill] = (),
    kept: Path | None = None,
    answer: JsonObject | None = None,
) -> AsyncGenerator[AgentSession]:
    """A session on a server of its own, started in a workspace holding ``skills``.

    The server stops when the block ends, and its workspace and home are removed with it. With
    ``kept``, they stay in that folder, and a later call with the same folder continues the
    session it holds. With ``answer``, the agent ends its run by giving an answer that meets
    that JSON Schema, through the tool ``ANSWER_TOOL``.
    """
    await check_version()
    password = secrets.token_urlsafe(32)
    with _folder(kept) as home:
        workspace = home / "workspace"
        workspace.mkdir(exist_ok=True)
        write_skills(workspace, skills)
        _write_plugin(workspace)
        settings = config(model, agent, mcp, ANSWER_TOOL if answer else None)
        asked = (
            {"ENGINE_ANSWER_SCHEMA": json.dumps(answer), "ENGINE_ANSWER_TOOL": ANSWER_TOOL}
            if answer
            else {}
        )
        environment = _environment(home, settings, model, password) | asked | (env or {})
        process = await asyncio.create_subprocess_exec(
            *resolved(("opencode", "serve", "--port", "0", "--hostname", "127.0.0.1"), environment),
            cwd=workspace,
            env=environment,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
            limit=_LINE_LIMIT,
        )
        draining: asyncio.Future[None] | None = None
        try:
            base_url = await asyncio.wait_for(_address(process), timeout=120)
            draining = asyncio.ensure_future(_relay_output(process))
            login = httpx.BasicAuth("opencode", password)
            async with httpx.AsyncClient(
                base_url=base_url, auth=login, timeout=RUN_TIMEOUT_SECONDS
            ) as http:
                yield await AgentSession.open(http, model, kept=kept)
        finally:
            if draining is not None:
                draining.cancel()
            await _stopped(process)
