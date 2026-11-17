"""The sections of the draft a review payload holds, as the rules read them."""

from __future__ import annotations

from collections.abc import Mapping

from app.shared.json_objects import is_json_object


def draft_sections(payload: Mapping[str, object]) -> list[dict[str, object]]:
    """Each section object in ``payload["draft"]["sections"]``; none when there is no such list."""
    draft = payload.get("draft")
    sections = draft.get("sections") if is_json_object(draft) else None
    return [s for s in sections if is_json_object(s)] if isinstance(sections, list) else []


def step_parts(payload: Mapping[str, object]) -> list[tuple[str, dict[str, object]]]:
    """The unit id and part of each section of the draft whose ``part`` is an object."""
    found: list[tuple[str, dict[str, object]]] = []
    for section in draft_sections(payload):
        part = section.get("part")
        if is_json_object(part):
            found.append((str(section["unit_id"]), part))
    return found
