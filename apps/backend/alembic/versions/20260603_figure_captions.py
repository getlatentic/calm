"""Add vision-generated captions to textbook figure assets.

The dataset has no caption metadata (no figcaption, empty alt text), so a text-only writer
hallucinates what a figure shows. This adds an accurate `caption` to every image entry in
``textbook_records.asset_refs``, captioned by viewing each figure. Captions live in the
committed artifact ``docs/data-migrations/figure_captions.json`` (keyed by image filename);
this migration writes them into the DB so generation/transclusion can ground figure prose.

Revision ID: 20260603_figure_captions
Revises: 20260602_drop_legacy_tbls
Create Date: 2026-06-03
"""

from __future__ import annotations

import json
from pathlib import Path

import sqlalchemy as sa

from alembic import op

revision = "20260603_figure_captions"
down_revision = "20260602_drop_legacy_tbls"
branch_labels = None
depends_on = None

_CAPTIONS_PATH = (
    Path(__file__).resolve().parents[2] / "docs" / "data-migrations" / "figure_captions.json"
)
_SELECT = sa.text(
    "SELECT id, asset_refs FROM textbook_records "
    "WHERE asset_refs @> '[{\"asset_type\":\"image\"}]'"
)
_UPDATE = sa.text(
    "UPDATE textbook_records SET asset_refs = CAST(:asset_refs AS jsonb) WHERE id = :id"
)


def _captions() -> dict[str, str]:
    return json.loads(_CAPTIONS_PATH.read_text(encoding="utf-8"))


def upgrade() -> None:
    captions = _captions()
    connection = op.get_bind()
    updated = 0
    for row in connection.execute(_SELECT).fetchall():
        asset_refs = row.asset_refs or []
        changed = False
        for asset in asset_refs:
            if not (isinstance(asset, dict) and asset.get("asset_type") == "image"):
                continue
            filename = str(asset.get("src") or "").rsplit("/", 1)[-1]
            caption = captions.get(filename)
            if caption and asset.get("caption") != caption:
                asset["caption"] = caption
                changed = True
        if changed:
            connection.execute(_UPDATE, {"asset_refs": json.dumps(asset_refs), "id": row.id})
            updated += 1
    print(f"figure captions: updated {updated} textbook_records")


def downgrade() -> None:
    connection = op.get_bind()
    for row in connection.execute(_SELECT).fetchall():
        asset_refs = row.asset_refs or []
        changed = False
        for asset in asset_refs:
            if isinstance(asset, dict) and "caption" in asset:
                del asset["caption"]
                changed = True
        if changed:
            connection.execute(_UPDATE, {"asset_refs": json.dumps(asset_refs), "id": row.id})
