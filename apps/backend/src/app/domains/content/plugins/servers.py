"""``mcp.json``: the external MCP servers a plugin lists, and the tools the writer may use."""

from __future__ import annotations

import json
import re
from pathlib import Path

from app.domains.artefacts.core.domain.mcp_refs import McpServerRef, McpServerRefError
from app.domains.content.plugins.problems import Problem, Severity
from app.domains.content.plugins.standard import breaks_the_standard

MCP_FILE = "mcp.json"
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
    name: str,
    entry: object,
    tools: dict[str, list[str]],
    checks: dict[str, list[str]],
    artefact_file: str,
) -> tuple[McpServerRef | None, list[Problem]]:
    fields = {str(key): value for key, value in entry.items()} if isinstance(entry, dict) else {}
    if fields.get("type") != "streamable-http":
        listed = name in tools or name in checks
        skipped = Problem(
            MCP_FILE,
            f"{name}: skipped, the app connects to streamable-http servers only",
            Severity.ERROR if listed else Severity.WARNING,
        )
        return None, [skipped]
    secret, problems = _secret(name, fields.get("headers"))
    if name not in tools and name not in checks:
        problems.append(Problem(artefact_file, f"servers or checks lists the tools of {name}"))
    if problems:
        return None, problems
    try:
        ref = McpServerRef(
            name,
            str(fields.get("url")),
            tuple(tools.get(name, ())),
            secret,
            tuple(checks.get(name, ())),
        )
        return ref, []
    except McpServerRefError as error:
        return None, [Problem(MCP_FILE, str(error))]


def read_servers(
    folder: Path, tools: dict[str, list[str]], checks: dict[str, list[str]], artefact_file: str
) -> tuple[tuple[McpServerRef, ...], list[Problem]]:
    """The servers in ``folder``'s ``mcp.json``, each with the tools the artefact file lists.

    ``tools`` are the ones the writer may use and ``checks`` the ones the app calls to check a
    draft.
    """
    path = folder / MCP_FILE
    if not path.is_file():
        unused = [
            Problem(
                artefact_file,
                f"servers lists {name}, which has no {MCP_FILE}",
            )
            for name in sorted({*tools, *checks})
        ]
        return (), unused
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as error:
        return (), [Problem(MCP_FILE, f"is not valid JSON: {error}")]
    if broken := breaks_the_standard(MCP_FILE, "mcp", record):
        return (), broken
    listed = record["mcpServers"]
    servers: list[McpServerRef] = []
    problems: list[Problem] = []
    for name, entry in listed.items():
        ref, found = _entry(str(name), entry, tools, checks, artefact_file)
        problems += found
        if ref is not None:
            servers.append(ref)
    problems += [
        Problem(
            artefact_file,
            f"servers lists {name}, which {MCP_FILE} does not have",
        )
        for name in sorted({*tools, *checks} - set(map(str, listed)))
    ]
    return tuple(servers), problems
