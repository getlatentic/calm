"""Whether a draft has been through the second reader, so that it may be submitted.

A draft is read when its writer calls ``check_parts``. It may be submitted once the reader has
read its parts as they now stand and found nothing, or has read it as many times as the engine
reads a draft before it saves it: the reader is a model, and a fault it keeps finding that the
writer cannot clear must not hold a draft back for good.
"""

from __future__ import annotations

import hashlib
import json
from collections import OrderedDict
from collections.abc import Mapping
from dataclasses import dataclass

from calm.engine.loop import RESUMES
from calm.json_types import JsonObject

#: How many drafts' readings are kept; the least recently read are dropped first.
MOST_DRAFTS = 2000


def _fingerprint(parts: Mapping[str, JsonObject] | JsonObject) -> str:
    return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()


@dataclass
class _Reading:
    parts: str
    found_errors: bool
    times: int
    #: Each part's fingerprint as it was read, and the errors found in it.
    verdicts: dict[str, tuple[str, list[str]]]


class Readings:
    """What the second reader last found in each draft, by draft."""

    def __init__(self, most_drafts: int = MOST_DRAFTS, rounds: int = RESUMES + 1) -> None:
        self._most = most_drafts
        self._rounds = rounds
        self._seen: OrderedDict[str, _Reading] = OrderedDict()

    def unchanged(self, draft_id: str, parts: Mapping[str, JsonObject]) -> dict[str, list[str]]:
        """The errors last found in each part that is as it was when it was read."""
        reading = self._seen.get(draft_id)
        if reading is None:
            return {}
        return {
            unit_id: errors
            for unit_id, (fingerprint, errors) in reading.verdicts.items()
            if unit_id in parts and _fingerprint(parts[unit_id]) == fingerprint
        }

    def record(
        self, draft_id: str, parts: Mapping[str, JsonObject], found: Mapping[str, list[str]]
    ) -> None:
        """The reader has read the draft's parts and found these errors, by part."""
        times = self._seen[draft_id].times + 1 if draft_id in self._seen else 1
        verdicts = {
            unit_id: (_fingerprint(parts[unit_id]), list(errors))
            for unit_id, errors in found.items()
            if unit_id in parts
        }
        found_errors = any(found.values())
        self._seen[draft_id] = _Reading(_fingerprint(parts), found_errors, times, verdicts)
        self._seen.move_to_end(draft_id)
        while len(self._seen) > self._most:
            self._seen.popitem(last=False)

    def refusal(self, draft_id: str, parts: Mapping[str, JsonObject]) -> str | None:
        """Why the draft may not be submitted yet; none when it may."""
        reading = self._seen.get(draft_id)
        if reading is None or reading.parts != _fingerprint(parts):
            return "call check_parts on the draft as it now stands, then submit it"
        if reading.found_errors and reading.times < self._rounds:
            return (
                "check_parts found errors in the draft: correct each with revise_part, "
                "call check_parts again, then submit it"
            )
        return None
