"""``calm study run``: which runner each hypothesis and harness reaches, with what arguments."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from pathlib import Path

import pytest
from calm.cli import main as calm

from calm_study import cli, reproduce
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


def test_every_h1_arm_route_names_an_arm_of_that_harness() -> None:
    for harness, route in cli.ROUTES["h1"].items():
        if route.arm is not None:
            assert harness_for(route.arm).framework == harness


def test_with_no_options_each_hypothesis_reproduces_its_reported_run(
    runner_calls: list[tuple[str, list[str]]], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        reproduce,
        "reproduction_argv",
        lambda hypothesis, options: [f"--{hypothesis}-as-reported", *options],
    )

    calm(["study", "run", "h1"])
    calm(["study", "run", "h2", "--lessons", "t3-w05"])

    assert runner_calls == [
        ("calm_study.h1_condition_eval.runner", ["--generator", "compose-v2", "--h1-as-reported"]),
        (
            "calm_study.h2_personalisation_eval.runner",
            ["--h2-as-reported", "--lessons", "t3-w05"],
        ),
    ]


def test_an_experiment_runs_the_arm_the_study_reported(
    runner_calls: list[tuple[str, list[str]]],
) -> None:
    assert calm(["study", "run", "h1", "--experiment", "--label", "pre"]) == 0

    assert runner_calls == [
        ("calm_study.h1_condition_eval.runner", ["--generator", "compose-v2", "--label", "pre"])
    ]


def test_the_harness_may_follow_the_hypothesis(runner_calls: list[tuple[str, list[str]]]) -> None:
    calm(["study", "run", "h1", "--harness", "langgraph", "--repeats", "3"])

    assert runner_calls == [
        ("calm_study.h1_condition_eval.runner", ["--generator", "langgraph", "--repeats", "3"])
    ]


def test_another_dspy_arm_overrides_the_default(runner_calls: list[tuple[str, list[str]]]) -> None:
    calm(["study", "run", "h1", "--experiment", "--generator", "packed"])

    assert runner_calls[0][1] == ["--generator", "compose-v2", "--generator", "packed"]


def test_h2_and_the_deepseek_harness_take_no_arm(
    runner_calls: list[tuple[str, list[str]]],
) -> None:
    calm(["study", "run", "h2", "--experiment", "--lessons", "t3-w05"])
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


def test_root_is_where_the_runner_starts(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.chdir(Path.cwd())
    started_in: list[Path] = []

    def record_start(argv: Sequence[str]) -> int:
        started_in.append(Path.cwd())
        return 0

    monkeypatch.setattr(cli, "_runner", lambda module: record_start)

    calm(["study", "run", "h2", "--experiment", "--root", str(tmp_path)])

    assert started_in == [tmp_path.resolve()]
