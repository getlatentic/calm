"""What a failed job records as its error."""

from calm_dspy.engine.writer import TEACHER_VOICE

from app.domains.content_engine.infrastructure.harness.brief import (
    NATIVE_SKILLS_WRITER_PROMPT,
    WRITER_PROMPT,
)
from app.domains.content_engine.infrastructure.harness.lesson_brief import LESSON_PROMPT
from app.domains.content_engine.infrastructure.harness.opencode_server import (
    OpenCodeUnavailableError,
)
from app.infra.jobs.process import _described


def test_a_task_group_failure_records_the_error_inside_it() -> None:
    cause = RuntimeError("opencode 1.18.10 found; the adapter needs 2.4.4")
    wrapped = ExceptionGroup("outer", [ExceptionGroup("inner", [cause])])

    assert _described(wrapped) == "RuntimeError: opencode 1.18.10 found; the adapter needs 2.4.4"


def test_a_group_of_several_errors_is_recorded_as_the_group() -> None:
    group = ExceptionGroup("two failed", [ValueError("a"), KeyError("b")])

    assert _described(group).startswith("ExceptionGroup: two failed")


def test_a_missing_writer_is_recorded_as_its_code() -> None:

    wrapped = ExceptionGroup("task group", [OpenCodeUnavailableError("opencode 1.18.10 found")])
    assert _described(wrapped) == "writer_unavailable"


def test_every_agent_prompt_carries_the_teacher_voice() -> None:

    for prompt in (WRITER_PROMPT, NATIVE_SKILLS_WRITER_PROMPT, LESSON_PROMPT):
        assert TEACHER_VOICE in prompt
