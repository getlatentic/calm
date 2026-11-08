"""A content item's replay: each writing, each piece of feedback and each approval, in order."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefacts.core.application.ports import Approval
from app.domains.content.application.replay_timeline import replay_steps
from app.domains.content_engine.infrastructure.draft_runs import DraftRun

START = datetime(2026, 11, 1, 9, 0, tzinfo=timezone.utc)


def _at(minutes: int) -> datetime:
    return START + timedelta(minutes=minutes)


def _run(name: str, begins: int) -> DraftRun:
    return DraftRun(name, _at(begins), _at(begins + 4), calls=12, seconds=210.0)


def _feedback(turn: int, made_at: int, text: str = "Shorten the notes") -> RevisionRecord:
    return RevisionRecord(turn, text, "Two slides changed", None, _at(made_at))


def _approval(made_at: int, version: int = 2) -> Approval:
    return Approval("AP-1", version, "Teacher One", _at(made_at))


def test_the_first_writing_comes_first_and_the_approval_last() -> None:
    steps = replay_steps([_run("D1", 0)], [], [_approval(10, 1)])

    assert [step.kind for step in steps] == ["written", "approved"]
    assert steps[0].run is not None and steps[0].run.correlation_id == "D1"
    assert steps[1].detail == "Version 1 approved by Teacher One"


def test_feedback_sits_before_the_run_that_answered_it() -> None:
    steps = replay_steps(
        [_run("D1", 0), _run("D2", 20)],
        [_feedback(1, made_at=25)],
        [_approval(30)],
    )

    assert [step.kind for step in steps] == ["written", "feedback", "revised", "approved"]
    assert steps[1].detail == "Shorten the notes"
    assert steps[2].run is not None and steps[2].run.correlation_id == "D2"
    assert steps[2].detail == "Two slides changed"


def test_each_run_answers_the_feedback_of_its_own_turn() -> None:
    steps = replay_steps(
        [_run("D1", 0), _run("D2", 20), _run("D3", 40)],
        [_feedback(2, 45, "second"), _feedback(1, 25, "first")],
        [],
    )

    asked = [
        (step.kind, step.detail, step.run.correlation_id if step.run else None) for step in steps
    ]
    assert [kind for kind, _, _ in asked] == [
        "written",
        "feedback",
        "revised",
        "feedback",
        "revised",
    ]
    assert asked[1][1] == "first" and asked[2][2] == "D2"
    assert asked[3][1] == "second" and asked[4][2] == "D3"


def test_feedback_without_a_recorded_run_is_still_listed() -> None:
    steps = replay_steps([_run("D1", 0)], [_feedback(1, made_at=25)], [])

    assert [step.kind for step in steps] == ["written", "feedback"]
    assert steps[1].run is None


def test_content_with_no_runs_shows_only_its_decisions() -> None:
    steps = replay_steps([], [], [_approval(5)])

    assert [step.kind for step in steps] == ["approved"]


def test_an_approval_between_two_runs_keeps_its_place() -> None:
    steps = replay_steps(
        [_run("D1", 0), _run("D2", 20)], [_feedback(1, 25)], [_approval(10, 1), _approval(30, 2)]
    )

    assert [step.kind for step in steps] == [
        "written",
        "approved",
        "feedback",
        "revised",
        "approved",
    ]
