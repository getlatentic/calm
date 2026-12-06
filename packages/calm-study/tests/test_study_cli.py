"""``calm study``: which runner each command reaches, with what arguments."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from pathlib import Path

import pytest
from calm.cli import main as calm

from calm_study import cli
from calm_study.h1_condition_eval.generator_arms import harness_for


@pytest.fixture
def runner_calls(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, list[str]]]:
    """Each runner reached, as (module, argv), with no runner actually run."""
    calls: list[tuple[str, list[str]]] = []

    def fake_runner(module: str) -> Callable[[Sequence[str]], int]:
        def main(argv: Sequence[str]) -> int:
            calls.append((module, list(argv)))
            return 0

        return main

    monkeypatch.setattr(cli, "_runner", fake_runner)
    return calls


@pytest.fixture
def reported(monkeypatch: pytest.MonkeyPatch) -> None:
    """A reported run's arguments stood in by a marker, followed by the caller's selection."""
    monkeypatch.setattr(
        cli,
        "reproduction_argv",
        lambda hypothesis, selection: [f"<{hypothesis} as reported>", *selection],
    )


def test_every_h1_arm_route_names_an_arm_of_that_harness() -> None:
    for harness, route in cli.ROUTES["h1"].items():
        if route.arm is not None:
            assert harness_for(route.arm).framework == harness


@pytest.mark.usefixtures("reported")
def test_reproduce_runs_each_hypothesis_as_reported_under_dspy(
    runner_calls: list[tuple[str, list[str]]],
) -> None:
    assert calm(["study", "reproduce", "h1"]) == 0
    calm(["study", "reproduce", "h2"])

    assert runner_calls == [
        ("calm_study.h1_condition_eval.runner", ["--generator", "compose-v2", "<h1 as reported>"]),
        ("calm_study.h2_personalisation_eval.runner", ["<h2 as reported>"]),
    ]


@pytest.mark.usefixtures("reported")
def test_reproduce_passes_on_only_the_part_chosen_to_rerun(
    runner_calls: list[tuple[str, list[str]]],
) -> None:
    calm(["study", "reproduce", "h1", "--lessons", "t3-w05", "--conditions", "C3", "--repeats=1"])
    calm(["study", "reproduce", "h2", "--label", "mine", "--concurrency", "2"])

    assert [argv for _, argv in runner_calls] == [
        [
            "--generator", "compose-v2", "<h1 as reported>",
            "--lessons", "t3-w05", "--conditions", "C3", "--repeats", "1",
        ],
        ["<h2 as reported>", "--label", "mine", "--concurrency", "2"],
    ]  # fmt: skip


@pytest.mark.parametrize(
    "argv",
    [
        ["study", "reproduce", "h1", "--model", "openai/gpt-4o"],
        ["study", "reproduce", "h1", "--harness", "langgraph"],
        ["study", "reproduce", "h2", "--conditions", "C3"],
    ],
)
@pytest.mark.usefixtures("reported")
def test_reproduce_refuses_any_option_that_would_change_what_was_sent(
    argv: list[str], runner_calls: list[tuple[str, list[str]]]
) -> None:
    with pytest.raises(SystemExit) as stopped:
        calm(argv)

    assert stopped.value.code == 2
    assert runner_calls == []


def test_run_starts_the_dspy_arm_from_the_runners_defaults(
    runner_calls: list[tuple[str, list[str]]],
) -> None:
    assert calm(["study", "run", "h1", "--label", "pre"]) == 0

    assert runner_calls == [
        ("calm_study.h1_condition_eval.runner", ["--generator", "compose-v2", "--label", "pre"])
    ]


def test_the_harness_may_follow_the_hypothesis(runner_calls: list[tuple[str, list[str]]]) -> None:
    calm(["study", "run", "h1", "--harness", "langgraph", "--repeats", "3"])

    assert runner_calls == [
        ("calm_study.h1_condition_eval.runner", ["--generator", "langgraph", "--repeats", "3"])
    ]


def test_another_dspy_arm_overrides_the_default(runner_calls: list[tuple[str, list[str]]]) -> None:
    calm(["study", "run", "h1", "--generator", "packed"])

    assert runner_calls[0][1] == ["--generator", "compose-v2", "--generator", "packed"]


def test_h2_and_the_deepseek_harness_take_no_arm(
    runner_calls: list[tuple[str, list[str]]],
) -> None:
    calm(["study", "run", "h2", "--lessons", "t3-w05"])
    calm(["study", "run", "h1", "--harness", "deepseek-harness", "--lesson", "t3-w02"])

    assert runner_calls == [
        ("calm_study.h2_personalisation_eval.runner", ["--lessons", "t3-w05"]),
        ("calm_study.h1_condition_eval.harness_arm", ["--lesson", "t3-w02"]),
    ]


@pytest.mark.parametrize(
    "argv",
    [
        ["study", "run", "h2", "--harness", "langgraph"],
        ["study", "run", "h1", "--harness", "langgraph", "--generator", "compose-v2"],
        ["study", "run", "h1", "--harness", "dspy", "--generator=adk"],
    ],
)
def test_a_harness_that_cannot_run_it_is_refused(
    argv: list[str], runner_calls: list[tuple[str, list[str]]]
) -> None:
    assert calm(argv) == 2
    assert runner_calls == []


@pytest.mark.parametrize("command", [["reproduce", "h2"], ["run", "h2"]])
@pytest.mark.usefixtures("reported")
def test_root_is_where_the_runner_starts(
    command: list[str], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(Path.cwd())
    started_in: list[Path] = []

    def record_start(argv: Sequence[str]) -> int:
        started_in.append(Path.cwd())
        return 0

    monkeypatch.setattr(cli, "_runner", lambda module: record_start)

    calm(["study", *command, "--root", str(tmp_path)])

    assert started_in == [tmp_path.resolve()]
