"""Asset manifest + resolver: the source assets a step may place, by stable ref id.

The LLM is given the manifest (ref_id + human description) and references assets by id; the
resolver turns a ref id into the verbatim, provenance-tagged source block. The LLM never
sees or emits the asset content — only its id.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.shared.json_types import JsonObject
from experiments.source_transclusion.transclude import extract_display_math, extract_image_urls

# Human descriptions for ch01-b035's figures (derived from the textbook context around them).
_FIGURE_DESCRIPTIONS = [
    "Counting chart: counting in millions from 0 up to 1,000,000,000.",
    "Counting chart: counting from 999,990,100 up to 1,000,000,000 in hundreds and thousands.",
]


@dataclass
class Asset:
    ref_id: str
    kind: str  # "table" | "figure"
    description: str
    block: JsonObject  # the verbatim, provenance-tagged content block


def build_manifest(record: JsonObject) -> list[Asset]:
    """Build the placeable-asset manifest for one grounding record."""
    record_id = str(record.get("record_id") or "rec")
    content_text = str(record.get("content_text") or "")
    assets: list[Asset] = []

    for index, array in enumerate(extract_display_math(content_text), 1):
        ref_id = f"{record_id}:table{index}"
        assets.append(
            Asset(
                ref_id=ref_id,
                kind="table",
                description="Powers-of-ten table: Name | Number | Powers of ten, Ten to Billion.",
                block={
                    "id": ref_id,
                    "type": "explanation",
                    "content": f"$$\n{array}\n$$",
                    "source_record_id": record_id,
                    "transcluded": True,
                },
            )
        )
    for index, url in enumerate(extract_image_urls(record), 1):
        ref_id = f"{record_id}:fig{index}"
        description = (
            _FIGURE_DESCRIPTIONS[index - 1]
            if index - 1 < len(_FIGURE_DESCRIPTIONS)
            else f"Figure {index} from {record_id}."
        )
        assets.append(
            Asset(
                ref_id=ref_id,
                kind="figure",
                description=description,
                block={
                    "id": ref_id,
                    "type": "visual",
                    "variant": "image",
                    "url": url,
                    "source_record_id": record_id,
                    "transcluded": True,
                },
            )
        )
    return assets


def manifest_text(assets: list[Asset]) -> str:
    """The manifest as the LLM sees it: one `ref_id — description` line per asset."""
    return "\n".join(f"{asset.ref_id} — {asset.description}" for asset in assets)


def resolve(ref_id: str, assets: list[Asset]) -> JsonObject | None:
    """Return the verbatim block for a ref id, or None if the id is not in the manifest."""
    for asset in assets:
        if asset.ref_id == ref_id:
            return dict(asset.block)
    return None
