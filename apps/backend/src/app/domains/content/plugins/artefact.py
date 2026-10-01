"""``com.tosinamuda.lpcg/artefact.json``: what kind of material the plugin adds."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.domains.content.plugins.manifest import NAMESPACE
from app.domains.content.plugins.problems import Problem

ARTEFACT_FILE = f"{NAMESPACE}/artefact.json"
_KEYS = frozenset(
    {"type", "label", "audience", "made_from_a_plan_version", "spec", "skills", "servers"}
)


@dataclass(frozen=True)
class ArtefactFile:
    type: str
    label: str
    audience: str
    made_from_a_plan_version: bool
    #: The spec fields, as ``content_specifications`` stores them, without skills and servers.
    spec: dict[str, object]
    #: Names of the plugin's skill folders, in the order the spec pins them.
    skills: tuple[str, ...]
    #: The tools of each server in ``mcp.json`` the writer may use.
    servers: dict[str, list[str]]


def _text_fields(record: dict[str, object]) -> list[Problem]:
    return [
        Problem(ARTEFACT_FILE, f"{field} is a non-empty string")
        for field in ("type", "label", "audience")
        if not isinstance(record.get(field), str) or not str(record[field]).strip()
    ]


def _lists(record: dict[str, object]) -> list[Problem]:
    skills, servers = record.get("skills", []), record.get("servers", {})
    problems = []
    if not isinstance(skills, list) or not all(isinstance(name, str) for name in skills):
        problems.append(
            Problem(ARTEFACT_FILE, "skills lists the names of the plugin's skill folders")
        )
    valid = isinstance(servers, dict) and all(
        isinstance(tools, list) and all(isinstance(tool, str) for tool in tools)
        for tools in servers.values()
    )
    if not valid:
        problems.append(Problem(ARTEFACT_FILE, "servers maps each server to the list of its tools"))
    if not isinstance(record.get("spec"), dict):
        problems.append(Problem(ARTEFACT_FILE, "spec is an object holding the type's spec"))
    return problems


def read_artefact(folder: Path) -> tuple[ArtefactFile | None, list[Problem]]:
    """The artefact file in ``folder``, and everything wrong with it."""
    path = folder / ARTEFACT_FILE
    if not path.is_file():
        return None, [Problem(ARTEFACT_FILE, "add the file that says what the plugin makes")]
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as error:
        return None, [Problem(ARTEFACT_FILE, f"is not valid JSON: {error}")]
    if not isinstance(record, dict):
        return None, [Problem(ARTEFACT_FILE, "is a JSON object")]
    problems = [
        Problem(ARTEFACT_FILE, f"{key} is not a field here") for key in sorted(set(record) - _KEYS)
    ]
    problems += _text_fields(record) + _lists(record)
    if problems:
        return None, problems
    return ArtefactFile(
        type=record["type"],
        label=record["label"],
        audience=record["audience"],
        made_from_a_plan_version=bool(record.get("made_from_a_plan_version", True)),
        spec=dict(record["spec"]),
        skills=tuple(record.get("skills", [])),
        servers={name: list(tools) for name, tools in record.get("servers", {}).items()},
    ), []
