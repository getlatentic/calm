"""``mcp.json``: the external MCP servers a plugin lists, and the tools the writer may use."""

from __future__ import annotations

import json
import re
from pathlib import Path

from app.domains.artefacts.core.domain.mcp_refs import McpServerRef, McpServerRefError
from app.domains.content.plugins.problems import Problem

MCP_FILE = "mcp.json"
MCP_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json"
_BEARER = re.compile(r"^Bearer \$\{([A-Z][A-Z0-9_]*)\}$")


def _secret(name: str, headers: object) -> tuple[str | None, list[Problem]]:
    """The variable a server's bearer token is read from; only that header is supported."""
    if headers is None:
        return None, []
    if not isinstance(headers, dict):
        return None, [Problem(MCP_FILE, f"{name}: headers is an object")]
    found: str | None = None
    problems: list[Problem] = []
    for header, value in headers.items():
        matched = _BEARER.match(value) if isinstance(value, str) else None
        if header != "Authorization" or matched is None:
            problems.append(
                Problem(
                    MCP_FILE,
                    f'{name}: send only "Authorization": "Bearer ${{VARIABLE}}"; '
                    "the token is never written in the file",
                )
            )
        else:
            found = matched.group(1)
    return found, problems


def _entry(
    name: str, entry: object, tools: dict[str, list[str]]
) -> tuple[McpServerRef | None, list[Problem]]:
    fields = {str(key): value for key, value in entry.items()} if isinstance(entry, dict) else {}
    if fields.get("type") != "streamable-http":
        return None, [
            Problem(
                MCP_FILE, f'{name}: type is "streamable-http"; the app connects to no other kind'
            )
        ]
    secret, problems = _secret(name, fields.get("headers"))
    if name not in tools:
        problems.append(
            Problem("com.tosinamuda.lpcg/artefact.json", f"servers lists the tools of {name}")
        )
    if problems:
        return None, problems
    try:
        return McpServerRef(name, str(fields.get("url")), tuple(tools[name]), secret), []
    except McpServerRefError as error:
        return None, [Problem(MCP_FILE, str(error))]


def read_servers(
    folder: Path, tools: dict[str, list[str]]
) -> tuple[tuple[McpServerRef, ...], list[Problem]]:
    """The servers in ``folder``'s ``mcp.json``, each with the tools the artefact file lists."""
    path = folder / MCP_FILE
    if not path.is_file():
        unused = [
            Problem(
                "com.tosinamuda.lpcg/artefact.json",
                f"servers lists {name}, which has no {MCP_FILE}",
            )
            for name in tools
        ]
        return (), unused
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as error:
        return (), [Problem(MCP_FILE, f"is not valid JSON: {error}")]
    listed = record.get("mcpServers") if isinstance(record, dict) else None
    if not isinstance(listed, dict) or (record.get("$schema") != MCP_SCHEMA):
        return (), [Problem(MCP_FILE, f"has $schema {MCP_SCHEMA} and an mcpServers object")]
    servers: list[McpServerRef] = []
    problems: list[Problem] = []
    for name, entry in listed.items():
        ref, found = _entry(str(name), entry, tools)
        problems += found
        if ref is not None:
            servers.append(ref)
    problems += [
        Problem(
            "com.tosinamuda.lpcg/artefact.json",
            f"servers lists {name}, which {MCP_FILE} does not have",
        )
        for name in sorted(set(tools) - set(map(str, listed)))
    ]
    return tuple(servers), problems
