"""The textbook a lesson's materials are grounded in: its records, and the passage cited.

A lesson plan cites a textbook record as ``"<title> (<record-id>)"``. A material grounded in the
plan reads the passage of each record it cites. A host keeps the records where it likes; the
core reads them from a JSON Lines file, one record per line.
"""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from pathlib import Path
from typing import Protocol

from calm.json_types import JsonObject

_RECORD_ID_SUFFIX = re.compile(r"\(([\w-]+)\)\s*$")
#: What every record of a textbook file is, among the references a plan may be given.
TEXTBOOK_RECORD = "textbook_record"
#: Where a record's passage is read from, most LM-ready first.
_PASSAGE_FIELDS = ("prompt_text", "content_text", "content", "retrieval_text")


class SourceError(ValueError):
    """A textbook file that cannot be read as records."""


class Excerpts(Protocol):
    """The textbook passages behind a set of plan-reference citations."""

    async def excerpts_for(self, references: Sequence[str]) -> dict[str, str]:
        """``record_id -> passage text``, omitting references that resolve to nothing."""
        ...


def reference_record_id(reference: str) -> str | None:
    """The trailing ``(record-id)`` of a citation string, if present."""
    match = _RECORD_ID_SUFFIX.search(reference or "")
    return match.group(1) if match else None


def passage_of(record: JsonObject) -> str:
    """The text a material quotes from a record; empty when it has none."""
    for field in _PASSAGE_FIELDS:
        text = record.get(field)
        if isinstance(text, str) and text.strip():
            return text.strip()
    return ""


class TextbookFile:
    """A JSON Lines file of records, read once: the plan's sources and the passages cited."""

    def __init__(self, path: Path) -> None:
        self.records = _read_records(path)
        self._by_id = {str(record["record_id"]): record for record in self.records}

    async def excerpts_for(self, references: Sequence[str]) -> dict[str, str]:
        found: dict[str, str] = {}
        for reference in references:
            record_id = reference_record_id(reference)
            record = self._by_id.get(record_id) if record_id else None
            if record_id and record is not None and (text := passage_of(record)):
                found[record_id] = text
        return found


def _read_records(path: Path) -> list[JsonObject]:
    records: list[JsonObject] = []
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if not line.strip():
            continue
        try:
            record = json.loads(line)
        except ValueError as error:
            raise SourceError(f"{path}:{number}: is not JSON: {error}") from error
        if not isinstance(record, dict) or not str(record.get("record_id") or "").strip():
            raise SourceError(f"{path}:{number}: a record is an object with a record_id")
        records.append({"type": TEXTBOOK_RECORD, **record})
    return records
