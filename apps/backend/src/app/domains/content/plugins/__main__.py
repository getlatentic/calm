"""``python -m app.domains.content.plugins validate <folder>``: check a plugin folder."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from app.domains.content.plugins.problems import errors_in
from app.domains.content.plugins.reader import read_plugin


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("validate").add_argument("folder", type=Path)
    arguments = parser.parse_args(argv)
    plugin, problems = read_plugin(arguments.folder)
    for problem in problems:
        print(problem)
    if plugin is None or errors_in(problems):
        return 1
    print(f"{plugin.manifest.name}: valid ({plugin.definition.slug}, {len(plugin.skills)} skills)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
