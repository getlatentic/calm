"""``calm plugin``: make a new material's plugin folder, and check one.

calm plugin new <name> [--into DIR] [--describe TEXT --model ID]
calm plugin validate <folder>
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from calm.plugins.problems import errors_in
from calm.plugins.reader import read_plugins
from calm.plugins.scaffold import NewMaterial, ScaffoldError, placeholder, write_plugin


def add_plugin_commands(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    plugin = commands.add_parser("plugin", help="make and check material plugins")
    actions = plugin.add_subparsers(required=True, metavar="action")

    new = actions.add_parser("new", help="write a plugin folder for a new material")
    new.add_argument("name", help="the material's name: lowercase words joined by hyphens")
    new.add_argument("--into", type=Path, help="the folder to write (default: ./<name>)")
    new.add_argument("--describe", help="what the material is; a model drafts the plugin from it")
    new.add_argument("--model", help="the model that drafts it, e.g. openai/gpt-4o-mini")
    new.set_defaults(run=_new)

    validate = actions.add_parser("validate", help="report what a plugin folder gets wrong")
    validate.add_argument("folder", type=Path)
    validate.set_defaults(run=_validate)


def _new(args: argparse.Namespace) -> int:
    folder = args.into or Path(args.name)
    new, problems = _material(args)
    if new is None:
        _report(problems)
        return 1
    for path in write_plugin(folder, new):
        print(path)
    if problems:
        _report(problems)
        return 1
    if args.describe is None:
        print(f"Fill in every TODO, then: calm plugin validate {folder}")
    else:
        print(f"Read every file before you install it: calm plugin validate {folder}")
    return 0


def _material(args: argparse.Namespace) -> tuple[NewMaterial | None, list[str]]:
    if args.describe is None:
        return placeholder(args.name), []
    if args.model is None:
        raise ScaffoldError("--describe needs --model: the model that drafts the plugin")
    from calm.cli.models import language_model  # noqa: PLC0415  (only drafting needs a model)
    from calm.plugins.drafting import MaterialDrafter  # noqa: PLC0415

    drafted = MaterialDrafter(lm=language_model(args.model)).draft(args.name, args.describe)
    return drafted.new, drafted.problems


def _validate(args: argparse.Namespace) -> int:
    plugins, problems = read_plugins(args.folder)
    for problem in problems:
        print(problem)
    if errors_in(problems) or not plugins:
        return 1
    print(f"{args.folder}: {len(plugins)} material(s), ready to install")
    return 0


def _report(problems: list[str]) -> None:
    print("The draft still has these problems; fix them by hand:", file=sys.stderr)
    for problem in problems:
        print(f"  {problem}", file=sys.stderr)
