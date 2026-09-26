"""What the class reads of a construction: its procedure, checked against what the app checks.

A pupil constructs on plain paper, so a step never gives the app's coordinates or axes. And
every angle size the procedure states is one a result, or a step the app does, checks.
"""

from __future__ import annotations

import re

from app.shared.json_types import JsonValue

_PLACING = re.compile(r"\(\s*-?\d+(\.\d+)?\s*,\s*-?\d+|\bax[ie]s\b", re.IGNORECASE)
_DEGREES = re.compile(r"(\d+(?:\.\d+)?)\s*(?:°|\^\{?\\circ\}?|degrees?\b)", re.IGNORECASE)


def procedure(steps: list[dict[str, object]]) -> list[JsonValue]:
    """The numbered procedure the class reads: each step's sentence, where it has one."""
    return [line for step in steps if (line := str(step.get("say", "")).strip())]


def _checked_sizes(steps: list[dict[str, object]], claims: list[dict[str, object]]) -> set[float]:
    sizes = {claim.get("is") for claim in claims if "angle" in claim}
    sizes |= {step.get("angle") for step in steps if "point" in step}
    return {float(size) for size in sizes if isinstance(size, (int, float))}


def _repeats(said: list[str]) -> list[str]:
    """Each step whose sentence is the one the class has just read."""
    repeats, last = [], (0, "")
    for count, line in enumerate(said, start=1):
        if line and line == last[1]:
            repeats.append(f"step {count}: it repeats step {last[0]}; say each step once")
        if line:
            last = (count, line)
    return repeats


def misread(steps: list[dict[str, object]], claims: list[dict[str, object]]) -> list[str]:
    """Each place the procedure tells the class something the app does not stand behind."""
    wrong = [
        f"step {count}: say only what the class does; the coordinates and axes are for the "
        "app's drawing"
        for count, step in enumerate(steps, start=1)
        if _PLACING.search(str(step.get("say", "")))
    ]
    said = [str(step.get("say", "")).strip() for step in steps]
    wrong.extend(_repeats(said))
    checked = _checked_sizes(steps, claims)
    for size in dict.fromkeys(float(found) for found in _DEGREES.findall(" ".join(said))):
        if size not in checked:
            wrong.append(
                f"the procedure says {size:g}° but no result checks it: add a result such as "
                f'{{"angle": ["A", "B", "C"], "is": {size:g}}} naming the angle it makes'
            )
    if not procedure(steps):
        wrong.append("say at least one step, in the words the class reads")
    return wrong
