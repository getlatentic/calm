"""What a tool call found, in one line a person reads: its result, compressed."""

from __future__ import annotations

import json
import re

from app.shared.json_types import JsonObject

#: The longest an observation is, in characters.
_LONGEST = 220
_REFUSED = re.compile(r"^Error executing tool \w+:\s*")
_OBJECTIVE_PART = re.compile(r"the [\w-]+-po(\d+) part, at ")
_NUMBERED = re.compile(r"^\d+: ", re.MULTILINE)


def _short(text: str) -> str:
    line = _OBJECTIVE_PART.sub(lambda found: f"objective {int(found[1])}, ", " ".join(text.split()))
    return line if len(line) <= _LONGEST else line[: _LONGEST - 1].rstrip() + "…"


def _object_of(output: object) -> JsonObject:
    try:
        found = json.loads(output) if isinstance(output, str) else None
    except ValueError:
        return {}
    return {str(key): value for key, value in found.items()} if isinstance(found, dict) else {}


def _plural(count: int, noun: str) -> str:
    return f"{count} {noun}" if count == 1 else f"{count} {noun}s"


def _draft_state(result: JsonObject, *, opening: bool) -> str | None:
    """Where a draft stands after a call: what the checks found, or what is still to write."""
    issues = result.get("issues")
    if isinstance(issues, list) and issues:
        more = f" (and {len(issues) - 1} more)" if len(issues) > 1 else ""
        return _short(f"The checks found: {issues[0]}{more}")
    missing = result.get("missing")
    if not isinstance(missing, list):
        return None
    if missing:
        return f"{_plural(len(missing), 'part')} {'to write' if opening else 'still to write'}"
    return "Every part is written and the checks pass"


def observation(name: str, state: JsonObject) -> str | None:
    """The one line a finished call says to a person, or none when it has nothing to add."""
    if state.get("status") == "error":
        refused = _REFUSED.sub("", str(state.get("error") or "")).strip()
        return _short(refused) if refused else None
    output = state.get("output")
    if name in ("add_part", "revise_part", "read_draft", "start_draft"):
        return _draft_state(_object_of(output), opening=name == "start_draft")
    if name == "submit_draft":
        return "Saved for the teacher to review" if _object_of(output).get("saved_as") else None
    if name == "read" and isinstance(output, str):
        lines = len(_NUMBERED.findall(output))
        return _plural(lines, "line") if lines else None
    return None
