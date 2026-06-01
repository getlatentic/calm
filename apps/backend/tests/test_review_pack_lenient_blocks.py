"""Lenient block normalisation shared by the base writer + P1 personaliser.

A stray LLM field (e.g. 'title' on an explanation) must not invalidate output;
degenerate blocks are dropped; canonical blocks are strict ContentBlocks.
"""

from __future__ import annotations

from app.domains.artefacts.types.post_class_review_pack.application.item_writer import (
    ReviewPackItemOutput,
)
from app.domains.artefacts.types.post_class_review_pack.application.lenient_blocks import (
    normalize_lenient_blocks,
)


def test_review_pack_item_output_ignores_stray_fields():
    output = ReviewPackItemOutput.model_validate(
        {
            "items": [
                {"type": "explanation", "content": "Area is space inside a shape.", "title": "x"},
                {
                    "type": "worked_example",
                    "problem": "Area of 3x4",
                    "steps": [{"label": "S1", "content": "3*4=12", "note": "extra"}],
                    "final_answer": "12",
                    "header": "ignored",
                },
            ]
        }
    )
    blocks = normalize_lenient_blocks(output.items)
    assert [b["type"] for b in blocks] == ["explanation", "worked_example"]
    assert "title" not in blocks[0]
    assert "note" not in blocks[1]["steps"][0]
    assert all(b["id"] for b in blocks)


def test_degenerate_blocks_dropped():
    output = ReviewPackItemOutput.model_validate(
        {
            "items": [
                {"type": "explanation", "content": "   "},  # empty -> dropped
                {"type": "practice", "question": "", "answer": ""},  # incomplete -> dropped
                {"type": "explanation", "content": "Keep me."},
            ]
        }
    )
    blocks = normalize_lenient_blocks(output.items)
    assert len(blocks) == 1
    assert blocks[0]["content"] == "Keep me."
