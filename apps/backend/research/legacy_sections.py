"""Read a revision-note section in today's schema or in the schema before 2026-08-10.

Until 70b2118ae a section wrote practice and reflection as blocks. A June practice block
holds its questions with no answers, and today's practice item requires one, so the block
cannot become an item without inventing an answer key. It stays prose: an explanation
block with the text unchanged, opened with a label the way a stored note marks a
misconception repair. The model reads every word the June section held.
"""

from __future__ import annotations

from dataclasses import dataclass

from calm.json_types import JsonObject
from calm.revision_note.domain.section.schemas import ReviewPackSection

from research.json_shape import json_list, json_object, json_str

_RETIRED_BLOCK_LABELS = {
    "practice": "**Practice**\n\n",
    "reflection": "**Reflection**\n\n",
}


@dataclass(frozen=True)
class ReadSection:
    """A section in today's schema, and how many retired blocks it was read from."""

    section: ReviewPackSection
    retired_blocks: int


def read_section(raw: JsonObject) -> ReadSection:
    """The section, with any retired practice or reflection block kept as labelled prose."""
    blocks = []
    retired = 0
    for value in json_list(raw.get("blocks", [])):
        block = json_object(value)
        label = _RETIRED_BLOCK_LABELS.get(json_str(block["block_type"]))
        if label is not None:
            block = {**block, "block_type": "explanation", "text": label + json_str(block["text"])}
            retired += 1
        blocks.append(block)
    section = ReviewPackSection.model_validate({**raw, "blocks": blocks})
    return ReadSection(section=section, retired_blocks=retired)
