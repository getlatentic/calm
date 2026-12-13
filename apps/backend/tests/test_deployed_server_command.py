"""The command that serves the API keeps quiet sockets open and stops within systemd's limit.

The flags live in the systemd unit and ``package.json``; the limits they must meet live in the
nginx and systemd templates. This reads all of them, so a change to any one is checked
against the others.
"""

from __future__ import annotations

import json
import re
import shlex
from dataclasses import dataclass
from pathlib import Path

import pytest
from calm.engine import live
from uvicorn.main import main as uvicorn_cli

from app.domains.content_engine.application import comments
from app.infra.jobs import runner

_REPO = Path(__file__).resolve().parents[3]
_UNIT = _REPO / "deploy/ansible/roles/backend/templates/ptt-api.service.j2"
_NGINX = _REPO / "deploy/ansible/roles/nginx/templates/plan-to-tutor.conf.j2"
_SCRIPTS = _REPO / "apps/backend/package.json"
#: What the pools take to close once the jobs have stopped, with room to spare.
_POOLS_CLOSE_SECONDS = 3


@dataclass(frozen=True)
class _Served:
    ws: str
    ping_interval: float
    ping_timeout: float
    graceful_shutdown: float


def _uvicorn_options(command: str) -> _Served:
    words = shlex.split(re.sub(r"\{\{.*?\}\}", "8000", command))
    arguments = words[words.index("uvicorn") + 1 :]
    params = uvicorn_cli.make_context("uvicorn", arguments).params
    return _Served(
        ws=str(params["ws"]),
        ping_interval=float(params["ws_ping_interval"]),
        ping_timeout=float(params["ws_ping_timeout"]),
        graceful_shutdown=float(params["timeout_graceful_shutdown"] or "inf"),
    )


def _setting(text: str, pattern: str) -> str:
    found = re.search(pattern, text, re.MULTILINE)
    assert found, pattern
    return found.group(1)


def _commands() -> dict[str, str]:
    scripts = json.loads(_SCRIPTS.read_text(encoding="utf-8"))["scripts"]
    unit = _UNIT.read_text(encoding="utf-8")
    return {
        "systemd": _setting(unit, r"^ExecStart=(.*)$"),
        "start": scripts["start"],
        "dev": scripts["dev"],
    }


@pytest.mark.parametrize("name", ["systemd", "start", "dev"])
def test_a_quiet_websocket_is_pinged_before_nginx_closes_it(name: str) -> None:
    options = _uvicorn_options(_commands()[name])
    nginx_read_timeout = int(
        _setting(_NGINX.read_text(encoding="utf-8"), r"proxy_read_timeout (\d+)s;")
    )

    assert options.ws == "websockets-sansio"
    assert options.ping_interval + options.ping_timeout < nginx_read_timeout


def test_the_service_stops_before_systemd_kills_it() -> None:
    options = _uvicorn_options(_commands()["systemd"])
    stop_limit = int(_setting(_UNIT.read_text(encoding="utf-8"), r"^TimeoutStopSec=(\d+)$"))

    needed = (
        options.graceful_shutdown
        + 2 * live.CLOSE_GRACE_SECONDS
        + 2 * comments.CLOSE_SECONDS
        + 2 * runner._STOP_GRACE_SECONDS
        + _POOLS_CLOSE_SECONDS
    )
    assert needed < stop_limit
