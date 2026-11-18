"""``calm``: the framework from a shell.

calm plan       a lesson's scope, curriculum and textbook  -> plan.json
calm materials  plan.json and the textbook                 -> lesson-note.json, revision-note.json
calm notes      the materials and the class test's answers -> notes/<learner>.json
calm plugin     make and check material plugins
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence

from calm.cli.lesson_commands import add_lesson_commands
from calm.cli.notes_command import add_notes_command
from calm.cli.plugin_commands import add_plugin_commands
from calm.plugins.scaffold import ScaffoldError
from calm.sources import SourceError


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="calm", description="The CALM framework.")
    commands = parser.add_subparsers(required=True, metavar="command")
    add_lesson_commands(commands)
    add_notes_command(commands)
    add_plugin_commands(commands)
    args = parser.parse_args(argv)
    try:
        return int(args.run(args))
    except (ScaffoldError, SourceError, OSError, ValueError) as error:
        print(f"calm: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
