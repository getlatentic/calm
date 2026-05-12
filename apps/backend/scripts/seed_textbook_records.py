"""Seed the record-level linked textbook corpus into textbook_* tables.

Usage:
    cd apps/backend
    uv run python scripts/seed_textbook_records.py
    uv run python scripts/seed_textbook_records.py --packet packet-0001
"""

from __future__ import annotations

import argparse
import asyncio
import json
import logging
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from textbook_corpus_lib import (
    build_expected_snapshot,
    iter_packets,
    linked_manifest_path,
    verify_corpus,
)

import app.db.metadata  # noqa: F401
from app.db.session import AsyncSessionLocal
from app.domains.expert_content.models import (
    TextbookPacket,
    TextbookRecord,
    TextbookRecordSubtopic,
    TextbookSeedRun,
)

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(message)s")
logger = logging.getLogger(__name__)


def _coerce_text(value: object) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--packet",
        help="Seed only one packet, for example packet-0001.",
    )
    return parser.parse_args()


async def create_seed_run(packet_id: str | None, expected_record_count: int) -> uuid.UUID:
    seed_name = "textbook_records_seed"
    if packet_id:
        seed_name = f"{seed_name}:{packet_id}"

    async with AsyncSessionLocal() as db:
        run = TextbookSeedRun(
            seed_name=seed_name,
            source_manifest_path=str(linked_manifest_path()),
            source_record_count=expected_record_count,
            status="started",
            notes="Corpus verification passed. Seed run started.",
        )
        db.add(run)
        await db.commit()
        await db.refresh(run)
        return run.id


async def finalize_seed_run(
    seed_run_id: uuid.UUID,
    *,
    status: str,
    inserted_packet_count: int,
    inserted_record_count: int,
    inserted_link_count: int,
    notes: str,
) -> None:
    async with AsyncSessionLocal() as db:
        run = await db.get(TextbookSeedRun, seed_run_id)
        if run is None:
            return
        run.status = status
        run.inserted_packet_count = inserted_packet_count
        run.inserted_record_count = inserted_record_count
        run.inserted_link_count = inserted_link_count
        run.completed_at = datetime.now(timezone.utc)
        run.notes = notes
        await db.commit()


async def seed_packets(db: AsyncSession, packet_id: str | None = None) -> tuple[int, int, int]:
    packets = iter_packets(packet_id=packet_id)
    packet_ids = [packet["packet_id"] for packet in packets]

    if packet_ids:
        await db.execute(delete(TextbookPacket).where(TextbookPacket.packet_id.in_(packet_ids)))
        await db.flush()

    inserted_packet_count = 0
    inserted_record_count = 0
    inserted_link_count = 0

    for packet in packets:
        source_response_path = _coerce_text(
            packet.get("source_response_path") or packet["_source_path"]
        )
        packet_row = TextbookPacket(
            packet_id=packet["packet_id"],
            source_response_path=source_response_path or "",
            source_packet_manifest=_coerce_text(packet.get("source_packet_manifest")),
            record_count=len(packet.get("records") or []),
        )
        db.add(packet_row)
        inserted_packet_count += 1

        for record in packet.get("records") or []:
            db.add(
                TextbookRecord(
                    record_id=record["record_id"],
                    packet_id=packet["packet_id"],
                    record_type=record["record_type"],
                    parent_block_id=record.get("parent_block_id"),
                    chapter_id=_coerce_text(record.get("chapter_id")),
                    chapter_title=_coerce_text(record.get("chapter_title")),
                    heading_path=record.get("heading_path"),
                    source_html_path=_coerce_text(record.get("source_html_path")),
                    source_anchor_id=_coerce_text(record.get("source_anchor_id")),
                    source_type_guess=_coerce_text(record.get("source_type_guess")),
                    raw_html=_coerce_text(record.get("raw_html")),
                    prompt_text=_coerce_text(record.get("prompt_text")),
                    answer_text=_coerce_text(record.get("answer_text")),
                    content_text=_coerce_text(record.get("content_text")),
                    retrieval_text=record["retrieval_text"],
                    visibility_default=_coerce_text(record.get("visibility_default")),
                    asset_refs=record.get("asset_refs"),
                    llm_review_status=_coerce_text(record.get("llm_review_status")),
                    llm_review_notes=record.get("llm_review_notes"),
                    primary_subtopic_id=_coerce_text(record["primary_subtopic_id"]) or "",
                    link_status=_coerce_text(record["link_status"]) or "",
                    link_notes=record.get("link_notes"),
                )
            )
            inserted_record_count += 1

            for subtopic_id in record.get("subtopic_ids") or []:
                db.add(
                    TextbookRecordSubtopic(
                        record_id=record["record_id"],
                        subtopic_id=subtopic_id,
                        is_primary=subtopic_id == record["primary_subtopic_id"],
                    )
                )
                inserted_link_count += 1

    await db.commit()
    return inserted_packet_count, inserted_record_count, inserted_link_count


async def main() -> None:
    args = parse_args()
    report = verify_corpus(packet_id=args.packet)
    if report["status"] != "pass":
        raise SystemExit(f"Corpus verification failed: {report}")

    expected = build_expected_snapshot(packet_id=args.packet)
    seed_run_id = await create_seed_run(args.packet, expected["record_count"])

    try:
        async with AsyncSessionLocal() as db:
            inserted_packet_count, inserted_record_count, inserted_link_count = await seed_packets(
                db,
                packet_id=args.packet,
            )
        if inserted_packet_count != expected["packet_count"]:
            raise RuntimeError(
                "Inserted packet count "
                f"{inserted_packet_count} != expected {expected['packet_count']}"
            )
        if inserted_record_count != expected["record_count"]:
            raise RuntimeError(
                "Inserted record count "
                f"{inserted_record_count} != expected {expected['record_count']}"
            )
        if inserted_link_count != expected["link_count"]:
            raise RuntimeError(
                f"Inserted link count {inserted_link_count} != expected {expected['link_count']}"
            )
    except Exception as exc:
        await finalize_seed_run(
            seed_run_id,
            status="failed",
            inserted_packet_count=0,
            inserted_record_count=0,
            inserted_link_count=0,
            notes=f"Seed failed: {exc}",
        )
        raise

    await finalize_seed_run(
        seed_run_id,
        status="completed",
        inserted_packet_count=inserted_packet_count,
        inserted_record_count=inserted_record_count,
        inserted_link_count=inserted_link_count,
        notes="Seed completed successfully.",
    )
    logger.info(
        "Seeded textbook corpus: packets=%d records=%d links=%d",
        inserted_packet_count,
        inserted_record_count,
        inserted_link_count,
    )


if __name__ == "__main__":
    asyncio.run(main())
