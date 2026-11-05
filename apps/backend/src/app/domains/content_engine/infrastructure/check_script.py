"""Run a plugin's check script in a child process, with the plugin's files beside it.

The script is plugin code, so it gets no secrets: an empty environment, a working directory
of its own, a time limit and limits on memory, file size and output.
"""

from __future__ import annotations

import asyncio
import json
import resource
import sys
import tempfile
from collections.abc import Mapping
from pathlib import Path, PurePosixPath

from app.shared.json_types import JsonObject

TIMEOUT_SECONDS = 20
_MEMORY_BYTES = 1 << 30
_FILE_BYTES = 1 << 20
_OUTPUT_BYTES = 1 << 20


class CheckScriptError(RuntimeError):
    """A plugin's check script did not run, or did not answer with a list of faults."""


def _limit_child() -> None:
    """Cap the child's CPU time, file size and memory; a platform may refuse a limit.

    The wall-clock timeout in ``run_check_script`` bounds the run on a platform that does.
    """
    for kind, value in (
        (resource.RLIMIT_CPU, TIMEOUT_SECONDS),
        (resource.RLIMIT_FSIZE, _FILE_BYTES),
        (resource.RLIMIT_AS, _MEMORY_BYTES),
    ):
        try:
            resource.setrlimit(kind, (value, value))
        except (ValueError, OSError):
            continue


def _written(folder: Path, files: Mapping[str, str]) -> None:
    for name, text in files.items():
        path = PurePosixPath(name)
        if path.is_absolute() or ".." in path.parts:
            raise CheckScriptError(f"the plugin holds a file outside its folder: {name}")
        target = folder / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")


def _faults_of(output: bytes) -> list[str]:
    try:
        faults = json.loads(output)
    except ValueError as error:
        raise CheckScriptError(f"the check wrote no JSON: {error}") from error
    if not isinstance(faults, list) or not all(isinstance(fault, str) for fault in faults):
        raise CheckScriptError("the check writes a JSON list of strings, one for each fault")
    return faults


async def run_check_script(files: Mapping[str, str], script: str, payload: JsonObject) -> list[str]:
    """The faults ``script`` finds in ``payload``; ``files`` are the plugin folder's text files."""
    with tempfile.TemporaryDirectory(prefix="plugin-check-") as folder:
        _written(Path(folder), files)
        process = await asyncio.create_subprocess_exec(
            sys.executable,
            "-E",
            "-s",
            "-B",
            script,
            cwd=folder,
            env={},
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            preexec_fn=_limit_child,  # noqa: PLW1509 - the limits apply to the child only
        )
        try:
            out, err = await asyncio.wait_for(
                process.communicate(json.dumps(payload).encode()), TIMEOUT_SECONDS
            )
        except TimeoutError as error:
            process.kill()
            await process.wait()
            raise CheckScriptError(f"{script} ran past {TIMEOUT_SECONDS} seconds") from error
    if process.returncode != 0:
        raise CheckScriptError(f"{script} failed: {err.decode(errors='replace')[-600:]}")
    if len(out) > _OUTPUT_BYTES:
        raise CheckScriptError(f"{script} wrote more than {_OUTPUT_BYTES} bytes")
    return _faults_of(out)
