"""A valid artefact plugin folder to break one way at a time."""

from __future__ import annotations

import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

from app.domains.content.plugins.artefact import ARTEFACT_FILE
from app.domains.content.plugins.manifest import PLUGIN_SCHEMA
from app.domains.content.plugins.servers import MCP_SCHEMA
from tests.content_engine_support import PARTS

SKILL_MD = """---
name: show-the-working
description: Use for any worked example.
---
Work every example line by line.
"""


def artefact_record(type_slug: str = "worked-examples") -> dict[str, object]:
    return {
        "type": type_slug,
        "label": "Worked examples",
        "audience": "learner",
        "spec": {
            "material": "worked examples for one step of the lesson",
            "audience": "{reader} revising at home",
            "levels": ["class_level"],
            "requirements": ["Show every step of the working."],
            "unit": "plan_step",
            "parts": PARTS,
        },
        "skills": ["show-the-working"],
        "servers": {"maths": ["solve"]},
    }


def mcp_record() -> dict[str, object]:
    server = {
        "type": "streamable-http",
        "url": "https://tools.example.org/mcp",
        "headers": {"Authorization": "Bearer ${MATHS_TOKEN}"},
    }
    return {"$schema": MCP_SCHEMA, "mcpServers": {"maths": server}}


def write_plugin(
    folder: Path, name: str = "worked-examples", type_slug: str = "worked-examples"
) -> Path:
    """A plugin that validates, at ``folder``."""
    folder.mkdir(parents=True, exist_ok=True)
    manifest = {"$schema": PLUGIN_SCHEMA, "name": name, "version": "1.0.0", "description": "x"}
    (folder / "plugin.json").write_text(json.dumps(manifest))
    (folder / "mcp.json").write_text(json.dumps(mcp_record()))
    skill = folder / "skills" / "show-the-working"
    skill.mkdir(parents=True, exist_ok=True)
    (skill / "SKILL.md").write_text(SKILL_MD)
    artefact = folder / ARTEFACT_FILE
    artefact.parent.mkdir(parents=True, exist_ok=True)
    artefact.write_text(json.dumps(artefact_record(type_slug)))
    return folder


def rewrite(path: Path, change: Callable[[dict[str, Any]], None]) -> None:
    """Load the JSON file, let ``change`` edit it, and save it."""
    record = json.loads(path.read_text())
    change(record)
    path.write_text(json.dumps(record))
