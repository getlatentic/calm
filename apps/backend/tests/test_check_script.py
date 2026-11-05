"""A plugin's check script runs in a child process with nothing of the engine's."""

from __future__ import annotations

import pytest

from app.domains.content_engine.infrastructure import check_script
from app.domains.content_engine.infrastructure.check_script import (
    CheckScriptError,
    run_check_script,
)

ECHO = """
import json, os, sys
payload = json.load(sys.stdin)
here = os.getcwd() != "/"
json.dump([f"{payload['n']} in {here}", f"secret {'SECRET' in os.environ}"], sys.stdout)
"""


@pytest.mark.asyncio
async def test_a_script_reads_the_payload_and_never_sees_the_engines_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SECRET", "the engine's")

    faults = await run_check_script({"check.py": ECHO}, "check.py", {"n": 7})

    assert faults == ["7 in True", "secret False"]


@pytest.mark.asyncio
async def test_a_script_imports_the_files_beside_it() -> None:
    files = {
        "scripts/check.py": (
            "import sys, json\nsys.path.insert(0, 'scripts')\nfrom helper import faults\n"
            "json.dump(faults(), sys.stdout)\n"
        ),
        "scripts/helper.py": "def faults():\n    return ['from the helper']\n",
    }

    assert await run_check_script(files, "scripts/check.py", {}) == ["from the helper"]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("script", "reason"),
    [
        ("raise SystemExit('boom')", "failed"),
        ("print('not json')", "wrote no JSON"),
        ("print('{\"a\": 1}')", "list of strings"),
        ("print('[1, 2]')", "list of strings"),
    ],
)
async def test_a_script_that_fails_or_answers_in_the_wrong_shape_is_an_error(
    script: str, reason: str
) -> None:
    with pytest.raises(CheckScriptError, match=reason):
        await run_check_script({"check.py": script}, "check.py", {})


@pytest.mark.asyncio
async def test_a_script_that_runs_too_long_is_stopped(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(check_script, "TIMEOUT_SECONDS", 1)

    with pytest.raises(CheckScriptError, match="ran past 1 seconds"):
        await run_check_script({"check.py": "import time\ntime.sleep(30)"}, "check.py", {})


@pytest.mark.asyncio
@pytest.mark.parametrize("name", ["../escape.py", "/abs/escape.py"])
async def test_a_file_outside_the_plugin_folder_is_refused(name: str) -> None:
    with pytest.raises(CheckScriptError, match="outside its folder"):
        await run_check_script({"check.py": "", name: ""}, "check.py", {})
