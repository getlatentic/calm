"""``calm``: the framework from a shell.

calm plugin     make and check material plugins

An installed package adds its own commands through the ``calm.commands`` entry point group:
calm-dspy adds ``plan``, ``materials``, ``notes`` and ``draft``.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from importlib.metadata import entry_points

from calm.cli.plugin_commands import add_plugin_commands
from calm.plugins.scaffold import ScaffoldError
from calm.sources import SourceError

COMMANDS_GROUP = "calm.commands"


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="calm", description="The CALM framework.")
    commands = parser.add_subparsers(required=True, metavar="command")
    add_plugin_commands(commands)
    for entry in sorted(entry_points(group=COMMANDS_GROUP), key=lambda e: e.name):
        entry.load()(commands)
    args = parser.parse_args(argv)
    try:
        return int(args.run(args))
    except (ScaffoldError, SourceError, OSError, ValueError) as error:
        print(f"calm: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
