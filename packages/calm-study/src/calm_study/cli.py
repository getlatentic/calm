"""``calm study``: the CALM study from a shell. Nothing here opens a database.

calm study reproduce h1     the H1 run the study reports (c0c3-prism-objective), again
calm study reproduce h2     the H2 run the study reports (h2-deepseek-clean), again

A reproduction takes the reported run's recorded settings and the pipeline version that
generated it. H1 refuses to start while any input it fingerprinted differs under today's
code. ``calm study reproduce h1 --help`` lists what a reproduction may still choose.

calm study run h1 --label pre             a new run of today's code, from the runner's defaults
calm study run h1 --harness langgraph     the H1 conditions through another agent framework

``calm study run`` passes every other option to the harness's runner, and
``calm study run h1 --help`` prints the runner's own options.
"""

from __future__ import annotations

import argparse
import importlib
import os
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path

from calm_study.reproduce import REPORTED_RUNS, reproduction_argv
from calm_study.run_folders import add_run_arguments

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

#: What a reproduction may still choose, besides where it is written: a part of what it reruns.
_SELECTION = {
    "h1": ("--lessons", "--conditions", "--repeats"),
    "h2": ("--lessons", "--concurrency"),
}


def add_study_command(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    study = commands.add_parser("study", help="reproduce the CALM study, or run its harnesses")
    actions = study.add_subparsers(required=True, metavar="action")
    _add_reproduce(actions)
    _add_run(actions)


def _add_reproduce(actions: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    reproduce = actions.add_parser(
        "reproduce",
        help="run a hypothesis's reported run again",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    hypotheses = reproduce.add_subparsers(required=True, metavar="hypothesis")
    for hypothesis, run in REPORTED_RUNS.items():
        reported = run.label
        parser = hypotheses.add_parser(hypothesis, help=f"run {reported} again")
        add_run_arguments(parser, stem_help=f"name the reproduction (default {reported}-repro)")
        parser.add_argument("--lessons", nargs="+", help="rerun only these lessons")
        if hypothesis == "h1":
            parser.add_argument("--conditions", nargs="+", help="rerun only these conditions")
            parser.add_argument("--repeats", type=int, help="rerun only the first N draws")
        else:
            parser.add_argument("--concurrency", type=int, help="learners personalised at once")
        _add_root(parser)
        parser.set_defaults(run=reproduce_study, hypothesis=hypothesis)


def _add_run(actions: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    run = actions.add_parser(
        "run",
        help="run H1 or H2 on today's code under one harness",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    _add_run_options(run)
    run.add_argument("hypothesis", choices=tuple(ROUTES))
    run.add_argument("options", nargs=argparse.REMAINDER, help="passed to the harness's runner")
    run.set_defaults(run=run_study)


def _add_root(parser: argparse.ArgumentParser) -> None:
    parser.add_argument(
        "--root",
        type=Path,
        default=None,
        help="the folder holding research/ and .env (default: the current folder)",
    )


def _add_run_options(parser: argparse.ArgumentParser) -> None:
    harnesses = sorted({name for routes in ROUTES.values() for name in routes})
    parser.add_argument("--harness", default="dspy", choices=harnesses)
    _add_root(parser)


def reproduce_study(args: argparse.Namespace) -> int:
    """Run the hypothesis's reported run again, narrowed to the part the caller chose."""
    _start_in(args.root)
    selection: list[str] = []
    for flag in ("--label", "--resume", *_SELECTION[args.hypothesis]):
        value = getattr(args, flag.removeprefix("--"))
        if value is not None:
            values = value if isinstance(value, list) else [value]
            selection += [flag, *map(str, values)]
    route = ROUTES[args.hypothesis]["dspy"]
    return _runner(route.module)(route.argv(reproduction_argv(args.hypothesis, selection)))


def run_study(args: argparse.Namespace) -> int:
    """Run the hypothesis on today's code under the chosen harness, with the runner's options."""
    own = argparse.ArgumentParser(add_help=False)
    _add_run_options(own)
    own.set_defaults(harness=None, root=None)
    placed, options = own.parse_known_args(args.options)
    harness = placed.harness or args.harness
    route = ROUTES[args.hypothesis].get(harness)
    if route is None:
        raise ValueError(
            f"{args.hypothesis} runs under {', '.join(ROUTES[args.hypothesis])}, not {harness}"
        )
    _start_in(placed.root or args.root)
    _check_generator(harness, route, options)
    return _runner(route.module)(route.argv(options))


def _start_in(root: Path | None) -> None:
    if root is not None:
        # The harnesses read research/ and .env under the current folder.
        os.chdir(root)


def _runner(module: str) -> Callable[[list[str]], int]:
    main: Callable[[list[str]], int] = importlib.import_module(module).main
    return main


def _check_generator(harness: str, route: Route, options: Sequence[str]) -> None:
    """Refuse a ``--generator`` whose arm belongs to another harness than the one named."""
    flags = {option.split("=", 1)[0] for option in options if option.startswith("--")}
    if route.arm is None or "--generator" not in flags:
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
