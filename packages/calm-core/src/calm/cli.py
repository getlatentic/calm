"""``calm``: the framework from a shell.

calm plugin new <name> [--into DIR] [--describe TEXT --model ID]
calm plugin validate <folder>
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path

from calm.plugins.problems import errors_in
from calm.plugins.reader import read_plugins
from calm.plugins.scaffold import NewMaterial, ScaffoldError, placeholder, write_plugin


def main(argv: Sequence[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    try:
        return int(args.run(args))
    except ScaffoldError as error:
        print(f"calm: {error}", file=sys.stderr)
        return 2


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="calm", description="The CALM framework.")
    commands = parser.add_subparsers(required=True, metavar="command")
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
    return parser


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
    import dspy  # noqa: PLC0415  (only drafting needs a model)
    import litellm  # noqa: PLC0415

    from calm.plugins.drafting import MaterialDrafter  # noqa: PLC0415

    # LiteLLM's aiohttp transport closes its sessions when the interpreter is torn down, after
    # aiohttp's own module has gone, and prints a traceback. A command's few calls use httpx.
    litellm.disable_aiohttp_transport = True

    drafted = MaterialDrafter(lm=dspy.LM(args.model)).draft(args.name, args.describe)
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


if __name__ == "__main__":
    sys.exit(main())
