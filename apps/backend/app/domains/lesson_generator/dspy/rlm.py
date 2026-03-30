from __future__ import annotations

import os
import shutil
import subprocess
from contextlib import contextmanager
from typing import Any, Callable, Iterator

import dspy
from dspy.primitives.code_interpreter import CodeInterpreter, CodeInterpreterError
from dspy.primitives.python_interpreter import PythonInterpreter


def _resolve_deno_executable(command: str) -> str:
    if os.path.sep in command:
        return command

    resolved = shutil.which(command)
    if resolved:
        return resolved

    fallback = os.path.expanduser("~/.deno/bin/deno")
    if os.path.exists(fallback):
        return fallback

    return command


def _augment_deno_command(command: list[str], *, runner_dir: str) -> list[str]:
    if len(command) < 2:
        return list(command)

    augmented = list(command)
    augmented[0] = _resolve_deno_executable(augmented[0])
    if augmented[1] != "run":
        return augmented

    insert_at = 2
    for flag in ("--no-config", "--node-modules-dir=auto"):
        if flag in augmented:
            continue
        augmented.insert(insert_at, flag)
        insert_at += 1

    allow_read_path = os.path.abspath(runner_dir)
    for index, arg in enumerate(augmented):
        if not arg.startswith("--allow-read="):
            continue
        read_paths = [path for path in arg.removeprefix("--allow-read=").split(",") if path]
        if allow_read_path not in read_paths:
            read_paths.append(allow_read_path)
        augmented[index] = "--allow-read=" + ",".join(read_paths)
        break

    return augmented


def _format_startup_error(error: Exception) -> str:
    details = str(error).strip() or error.__class__.__name__
    return (
        "Lesson-plan RLM sandbox failed to start. "
        "DSPy RLM requires Deno plus the Pyodide bootstrap to be available. "
        "This backend now launches Deno with `--no-config` and "
        "`--node-modules-dir=auto` to support Deno 2 npm imports. "
        "If startup still fails, ensure the host can fetch or has already cached "
        "`npm:pyodide` and the Deno std modules used by DSPy's runner. "
        f"Original error: {details}"
    )


class LessonPlanPythonInterpreter(PythonInterpreter):
    def __init__(self, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._runner_cwd = os.path.dirname(self._get_runner_path())
        self.deno_command = _augment_deno_command(
            self.deno_command,
            runner_dir=self._runner_cwd,
        )

    def _ensure_deno_process(self) -> None:
        if self.deno_process is None or self.deno_process.poll() is not None:
            try:
                self.deno_process = subprocess.Popen(
                    self.deno_command,
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    encoding="UTF-8",
                    env=os.environ.copy(),
                    cwd=self._runner_cwd,
                )
            except FileNotFoundError as error:
                install_instructions = (
                    "Deno executable not found. Please install Deno to proceed.\n"
                    "Installation instructions:\n"
                    "> curl -fsSL https://deno.land/install.sh | sh\n"
                    "*or*, on macOS with Homebrew:\n"
                    "> brew install deno\n"
                    "For additional configurations: "
                    "https://docs.deno.com/runtime/getting_started/installation/"
                )
                raise CodeInterpreterError(install_instructions) from error
            self._health_check()


class LessonPlanRLM(dspy.RLM):
    def _prepare_interpreter(self, interpreter: CodeInterpreter) -> None:
        if hasattr(interpreter, "start"):
            try:
                interpreter.start()
            except CodeInterpreterError as error:
                raise CodeInterpreterError(_format_startup_error(error)) from error

    @contextmanager
    def _interpreter_context(
        self,
        execution_tools: dict[str, Callable],
    ) -> Iterator[CodeInterpreter]:
        if self._interpreter is not None:
            self._inject_execution_context(self._interpreter, execution_tools)
            self._prepare_interpreter(self._interpreter)
            yield self._interpreter
            return

        repl = LessonPlanPythonInterpreter(
            tools=execution_tools,
            output_fields=self._get_output_fields_info(),
        )
        try:
            self._prepare_interpreter(repl)
            yield repl
        finally:
            repl.shutdown()
