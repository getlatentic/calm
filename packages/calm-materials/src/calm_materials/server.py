"""The shipped materials' checks and additions as an MCP server.

A host that keeps no drafts of its own runs this server. Each check tool takes the draft and its
``source`` and answers ``{"faults": [...]}``; each adding tool takes the lesson's plan and answers
``{"additions": {...}}``. A host that also sends ``draft_id`` is not refused: the tools ignore it.
"""

from __future__ import annotations

import argparse
from collections.abc import Sequence

from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.rules import Rule
from mcp.server import MCPServer

from calm_materials.additions import ADDERS, Adder
from calm_materials.checks import CHECKS


def materials_server() -> MCPServer:
    server = MCPServer("calm-materials", instructions="Checks and additions for CALM materials.")
    for name, check in CHECKS.items():
        _add_check(server, name, check)
    for name, adder in ADDERS.items():
        _add_adder(server, name, adder)
    return server


def _add_check(server: MCPServer, name: str, check: Rule) -> None:
    @server.tool(
        name=name,
        description=(
            "The faults of a draft ({type, sections}) against its source (the lesson's approved "
            "note and objectives); an empty list means it passes."
        ),
    )
    def faults(draft: JsonObject, source: JsonObject | None = None) -> JsonObject:
        return {"faults": list(check({"draft": draft, "source": source}))}


def _add_adder(server: MCPServer, name: str, adder: Adder) -> None:
    @server.tool(
        name=name,
        description="The fields to save beside a draft's content, from the lesson's plan.",
    )
    def additions(plan: JsonObject | None = None) -> JsonObject:
        view = SessionPlanView.model_validate(plan) if plan is not None else None
        return {"additions": adder(view)}


def main(argv: Sequence[str] | None = None) -> None:
    """``calm-materials``: serve the tools over stdio, or over streamable HTTP with ``--port``."""
    parser = argparse.ArgumentParser(prog="calm-materials", description=main.__doc__)
    parser.add_argument("--port", type=int, help="serve over streamable HTTP on this port")
    args = parser.parse_args(argv)
    server = materials_server()
    if args.port is None:
        server.run("stdio")
    else:
        server.run("streamable-http", port=args.port)
