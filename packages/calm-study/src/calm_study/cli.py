"""``calm study``: run the study's harnesses from a shell. Nothing here opens a database.

calm study run h1           the H1 run the study reports (c0c3-prism-objective), again
calm study run h2           the H2 run the study reports (h2-deepseek-clean), again

A reproduction takes the run's recorded settings and the pipeline version that wrote it.
H1 refuses to start while any input it fingerprinted differs under today's code. It still
takes options that choose where it is written and what part it reruns: ``--label``,
``--lessons``, and for H1 ``--conditions`` and ``--repeats``.

calm study run h1 --experiment --label pre      today's code with the runner's defaults
calm study run h1 --harness langgraph           the conditions through another framework
                                                (every harness but dspy is an experiment)

An experiment passes every other option to the harness's runner;
``calm study run h1 --experiment --help`` prints the runner's own options.
"""

from __future__ import annotations

import argparse
import importlib
import os
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

#: The DSPy arm the study reported, and the one production wires.
STUDY_ARM = "compose-v2"


@dataclass(frozen=True)
class Route:
    """Where one hypothesis under one harness runs: a module's ``main(argv)``, and its arm."""

    module: str
    arm: str | None = None

    def argv(self, options: Sequence[str]) -> list[str]:
        """The runner's arguments: the harness's arm first, so a later ``--generator`` wins."""
        return (["--generator", self.arm] if self.arm else []) + list(options)


_H1_RUNNER = "calm_study.h1_condition_eval.runner"

#: Harness names are the frameworks the H1 runner records for each arm (``Harness.framework``).
ROUTES: dict[str, dict[str, Route]] = {
    "h1": {
        "dspy": Route(_H1_RUNNER, STUDY_ARM),
        "langgraph": Route(_H1_RUNNER, "langgraph"),
        "google-adk": Route(_H1_RUNNER, "adk"),
        "deepagents": Route(_H1_RUNNER, "deepagents"),
        "deepseek-harness": Route("calm_study.h1_condition_eval.harness_arm"),
    },
    "h2": {
        "dspy": Route("calm_study.h2_personalisation_eval.runner"),
    },
}


def _add_own_options(parser: argparse.ArgumentParser) -> None:
    harnesses = sorted({name for routes in ROUTES.values() for name in routes})
    parser.add_argument("--harness", default="dspy", choices=harnesses)
    parser.add_argument(
        "--root",
        type=Path,
        default=None,
        help="the folder holding research/ and .env (default: the current folder)",
    )
    parser.add_argument(
        "--experiment",
        action="store_true",
        default=False,
        help="run today's code with your own options instead of the study's reported run",
    )


def add_study_command(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    study = commands.add_parser("study", help="run the study's H1 and H2 harnesses")
    actions = study.add_subparsers(required=True, metavar="action")
    run = actions.add_parser(
        "run",
        help="run H1 or H2 under one harness",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    _add_own_options(run)
    run.add_argument("hypothesis", choices=tuple(ROUTES))
    run.add_argument("options", nargs=argparse.REMAINDER, help="passed to the harness's runner")
    run.set_defaults(run=run_study)


def run_study(args: argparse.Namespace) -> int:
    """Reproduce the hypothesis's reported run, or run an experiment under the chosen harness."""
    own = argparse.ArgumentParser(add_help=False)
    _add_own_options(own)
    own.set_defaults(harness=None, root=None, experiment=False)
    placed, options = own.parse_known_args(args.options)
    harness = placed.harness or args.harness
    root = placed.root or args.root
    # The study ran only under dspy, so any other harness is an experiment.
    reproduce = harness == "dspy" and not (placed.experiment or args.experiment)
    route = ROUTES[args.hypothesis].get(harness)
    if route is None:
        raise ValueError(
            f"{args.hypothesis} runs under {', '.join(ROUTES[args.hypothesis])}, not {harness}"
        )
    if root is not None:
        # Before any harness module is imported: they fix research/ and .env from the
        # current folder when they load.
        os.chdir(root)
    _check_generator(harness, route, options)
    if reproduce:
        from calm_study.reproduce import reproduction_argv

        options = reproduction_argv(args.hypothesis, options)
    return _runner(route.module)(route.argv(options))


def _runner(module: str) -> Callable[[list[str]], int]:
    main: Callable[[list[str]], int] = importlib.import_module(module).main
    return main


def option_flags(options: Sequence[str]) -> set[str]:
    """The long options named in an argument list, ``--x=1`` counted as ``--x``."""
    return {option.split("=", 1)[0] for option in options if option.startswith("--")}


def _check_generator(harness: str, route: Route, options: Sequence[str]) -> None:
    """Refuse a ``--generator`` whose arm belongs to another harness than the one named."""
    if route.arm is None or "--generator" not in option_flags(options):
        return
    # Imported here so that ``calm --help`` does not load DSPy and every framework arm.
    from calm_study.h1_condition_eval.generator_arms import GENERATOR_ARMS, harness_for

    chosen = _option_value(options, "--generator")
    if chosen not in GENERATOR_ARMS:
        return  # the runner refuses an unknown arm with the list of known ones
    framework = harness_for(chosen).framework
    if framework != harness:
        raise ValueError(f"arm {chosen} runs under {framework}, not {harness}")


def _option_value(options: Sequence[str], flag: str) -> str:
    for index, option in enumerate(options):
        if option.startswith(f"{flag}="):
            return option.split("=", 1)[1]
        if option == flag and index + 1 < len(options):
            return options[index + 1]
    return ""
