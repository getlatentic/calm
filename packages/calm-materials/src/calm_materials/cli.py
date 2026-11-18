"""``calm-materials``: serve the shipped materials' tools, or check a draft with them.

calm-materials serve [--port N]
calm-materials check draft.json [--source source.json]
"""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Sequence
from pathlib import Path

from calm.json_types import JsonObject
from calm.plugins.reader import read_plugins

from calm_materials import SHIPPED_DIR
from calm_materials.checks import CHECKS
from calm_materials.server import materials_server


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="calm-materials", description="Serve the shipped materials' tools, or check a draft."
    )
    commands = parser.add_subparsers(required=True, metavar="command")
    serve = commands.add_parser("serve", help="serve the checks and additions over MCP")
    serve.add_argument("--port", type=int, help="serve over streamable HTTP on this port")
    serve.set_defaults(run=_serve)
    check = commands.add_parser("check", help="the faults of a draft, one per line")
    check.add_argument("draft", type=Path, help='a draft: {"type", "sections"}, as JSON')
    check.add_argument("--source", type=Path, help="the lesson's approved note and objectives")
    check.set_defaults(run=_check)
    args = parser.parse_args(argv)
    try:
        return int(args.run(args))
    except (OSError, ValueError) as error:
        print(f"calm-materials: {error}", file=sys.stderr)
        return 2


def _serve(args: argparse.Namespace) -> int:
    server = materials_server()
    if args.port is None:
        server.run("stdio")
    else:
        server.run("streamable-http", port=args.port)
    return 0


def _check(args: argparse.Namespace) -> int:
    """Run every check the type's shipped plugins list; exit with 1 when any finds a fault."""
    draft = _object(args.draft)
    source = _object(args.source) if args.source is not None else None
    listed = checks_for(str(draft.get("type") or ""))
    if not listed:
        raise ValueError(f"no shipped plugin checks drafts of type {draft.get('type')!r}")
    faults = [
        fault for name in listed for fault in CHECKS[name]({"draft": draft, "source": source})
    ]
    for fault in faults:
        print(fault)
    return 1 if faults else 0


def checks_for(type_slug: str) -> list[str]:
    """The material checks the shipped plugins of a type list, in the order they list them."""
    names: list[str] = []
    for folder in sorted(SHIPPED_DIR.iterdir()):
        for plugin in read_plugins(folder)[0]:
            if plugin.slug == type_slug:
                names += [t for ref in plugin.spec.mcp for t in ref.checks if t in CHECKS]
    return list(dict.fromkeys(names))


def _object(path: Path) -> JsonObject:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"{path} holds a JSON object")
    return value
