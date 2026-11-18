"""``calm plugin``: make a new material's plugin folder, and check one.

calm plugin new <name> [--into DIR]
calm plugin validate <folder>

``calm draft`` (from calm-dspy) drafts the plugin from a description with a model instead.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from calm.plugins.problems import errors_in
from calm.plugins.reader import read_plugins
from calm.plugins.scaffold import NewMaterial, placeholder, write_plugin


def add_plugin_commands(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    plugin = commands.add_parser("plugin", help="make and check material plugins")
    actions = plugin.add_subparsers(required=True, metavar="action")

    new = actions.add_parser("new", help="write a plugin folder for a new material")
    new.add_argument("name", help="the material's name: lowercase words joined by hyphens")
    new.add_argument("--into", type=Path, help="the folder to write (default: ./<name>)")
    new.set_defaults(run=_new)

    validate = actions.add_parser("validate", help="report what a plugin folder gets wrong")
    validate.add_argument("folder", type=Path)
    validate.set_defaults(run=_validate)


def _new(args: argparse.Namespace) -> int:
    folder = args.into or Path(args.name)
    return write_new_plugin(folder, placeholder(args.name), [], drafted=False)


def write_new_plugin(
    folder: Path, new: NewMaterial | None, problems: list[str], *, drafted: bool
) -> int:
    """Write the plugin and say what to do next; 1 when it still has problems."""
    if new is not None:
        for path in write_plugin(folder, new):
            print(path)
    if new is None or problems:
        _report(problems)
        return 1
    if drafted:
        print(f"Read every file before you install it: calm plugin validate {folder}")
    else:
        print(f"Fill in every TODO, then: calm plugin validate {folder}")
    return 0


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
