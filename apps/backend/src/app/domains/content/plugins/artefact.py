"""The artefact file: what kind of material the plugin adds."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from app.domains.content.plugins.problems import Problem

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


def _text(value: object) -> str | None:
    return value if isinstance(value, str) and value.strip() else None


def _strings(value: object) -> list[str] | None:
    if isinstance(value, list) and all(isinstance(item, str) for item in value):
        return [str(item) for item in value]
    return None


def _tools(value: object) -> dict[str, list[str]] | None:
    if not isinstance(value, dict):
        return None
    found: dict[str, list[str]] = {}
    for name, tools in value.items():
        listed = _strings(tools)
        if listed is None:
            return None
        found[str(name)] = listed
    return found


def _object(value: object) -> dict[str, object] | None:
    return {str(key): item for key, item in value.items()} if isinstance(value, dict) else None


def read_artefact(folder: Path, relative: str) -> tuple[ArtefactFile | None, list[Problem]]:
    """The artefact file at ``relative`` in ``folder``, and everything wrong with it."""
    file = relative.removeprefix("./")
    path = folder / file
    if not path.is_file():
        return None, [Problem(file, "add the file that says what the plugin makes")]
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as error:
        return None, [Problem(file, f"is not valid JSON: {error}")]
    if not isinstance(record, dict):
        return None, [Problem(file, "is a JSON object")]
    return _artefact(file, {str(key): value for key, value in record.items()})


def _artefact(file: str, record: dict[str, object]) -> tuple[ArtefactFile | None, list[Problem]]:
    problems = [Problem(file, f"{key} is not a field here") for key in sorted(set(record) - _KEYS)]
    text = {field: _text(record.get(field)) for field in ("type", "label", "audience")}
    problems += [
        Problem(file, f"{field} is a non-empty string")
        for field, value in text.items()
        if value is None
    ]
    skills, servers = _strings(record.get("skills", [])), _tools(record.get("servers", {}))
    spec = _object(record.get("spec"))
    if skills is None:
        problems.append(Problem(file, "skills lists the names of the plugin's skills"))
    if servers is None:
        problems.append(Problem(file, "servers maps each server to the list of its tools"))
    if spec is None:
        problems.append(Problem(file, "spec is an object holding the type's spec"))
    if problems or skills is None or servers is None or spec is None:
        return None, problems
    return ArtefactFile(
        type=str(text["type"]),
        label=str(text["label"]),
        audience=str(text["audience"]),
        made_from_a_plan_version=bool(record.get("made_from_a_plan_version", True)),
        spec=spec,
        skills=tuple(skills),
        servers=servers,
    ), []
