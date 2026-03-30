from __future__ import annotations

import pytest
from dspy.primitives.code_interpreter import CodeInterpreterError

from app.domains.lesson_generator.dspy import rlm as rlm_module


def test_lesson_plan_python_interpreter_uses_deno_2_safe_flags():
    interpreter = rlm_module.LessonPlanPythonInterpreter()

    assert interpreter.deno_command[1] == "run"
    assert "--no-config" in interpreter.deno_command
    assert "--node-modules-dir=auto" in interpreter.deno_command
    assert any(
        arg.startswith("--allow-read=") and interpreter._runner_cwd in arg
        for arg in interpreter.deno_command
    )
    assert interpreter.deno_command[-1].endswith("runner.js")


def test_lesson_plan_rlm_fails_fast_when_sandbox_startup_fails(monkeypatch):
    def _raise_start_error(self):
        raise CodeInterpreterError("npm:pyodide bootstrap failed")

    monkeypatch.setattr(rlm_module.LessonPlanPythonInterpreter, "start", _raise_start_error)

    rlm = rlm_module.LessonPlanRLM("question -> answer")

    with pytest.raises(CodeInterpreterError, match="Lesson-plan RLM sandbox failed to start"):
        with rlm._interpreter_context({}):
            pass
