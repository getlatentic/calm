from __future__ import annotations

from copy import deepcopy
from typing import Any


def textbook_record_id(record: dict[str, Any]) -> str:
    return str(record.get("record_id") or record.get("section_ref") or "").strip()


def normalize_textbook_records(reference_context: list[dict[str, Any]]) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for record in reference_context:
        if not isinstance(record, dict) or record.get("type") != "textbook_record":
            continue
        cloned = deepcopy(record)
        record_id = textbook_record_id(cloned)
        if not record_id:
            continue
        cloned["record_id"] = record_id
        normalized.append(cloned)
    return normalized


def build_record_catalog(textbook_records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    catalog: list[dict[str, Any]] = []
    for record in textbook_records:
        record_id = textbook_record_id(record)
        if not record_id:
            continue
        catalog.append(
            {
                "record_id": record_id,
                "title": str(record.get("title") or "").strip(),
                "record_type": str(record.get("record_type") or "").strip() or None,
                "section_ref": str(record.get("section_ref") or "").strip() or None,
                "source_html_path": str(record.get("source_html_path") or "").strip() or None,
                "source_anchor_id": str(record.get("source_anchor_id") or "").strip() or None,
                "has_image_asset": any(
                    isinstance(asset, dict)
                    and str(asset.get("asset_type") or "").strip() == "image"
                    and str(asset.get("src") or "").strip()
                    for asset in (record.get("asset_refs") or [])
                ),
            }
        )
    return catalog


def build_rlm_subtopic_corpus(textbook_records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    compact_records: list[dict[str, Any]] = []
    for record in textbook_records:
        record_id = textbook_record_id(record)
        if not record_id:
            continue
        retrieval_text = truncate_text(record.get("retrieval_text"), max_chars=700)
        content_excerpt = truncate_text(
            record.get("content") or record.get("answer_text") or record.get("prompt_text"),
            max_chars=700,
        )
        compact_records.append(
            {
                "record_id": record_id,
                "title": str(record.get("title") or "").strip(),
                "record_type": str(record.get("record_type") or "").strip() or None,
                "section_ref": str(record.get("section_ref") or "").strip() or None,
                "heading_path": record.get("heading_path"),
                "source_html_path": str(record.get("source_html_path") or "").strip() or None,
                "source_anchor_id": str(record.get("source_anchor_id") or "").strip() or None,
                "retrieval_text": retrieval_text,
                "content_excerpt": content_excerpt,
                "image_asset_count": sum(
                    1
                    for asset in (record.get("asset_refs") or [])
                    if isinstance(asset, dict)
                    and str(asset.get("asset_type") or "").strip() == "image"
                    and str(asset.get("src") or "").strip()
                ),
            }
        )
    return compact_records


def derive_textbook_references(
    evidence_summaries: list[dict[str, Any]],
    textbook_records: list[dict[str, Any]],
) -> list[str]:
    seen: set[tuple[str, str]] = set()
    references: list[str] = []

    for summary in evidence_summaries:
        for record in summary.get("records", []):
            title = str(record.get("title") or "").strip()
            section_ref = str(record.get("section_ref") or "").strip()
            if not title or not section_ref:
                continue
            key = (title, section_ref)
            if key in seen:
                continue
            seen.add(key)
            references.append(f"{title} ({section_ref})")

    if references:
        return references

    for record in textbook_records:
        title = str(record.get("title") or "").strip()
        section_ref = str(record.get("section_ref") or "").strip()
        if not title or not section_ref:
            continue
        key = (title, section_ref)
        if key in seen:
            continue
        seen.add(key)
        references.append(f"{title} ({section_ref})")

    return references


def truncate_text(value: Any, *, max_chars: int = 500) -> str:
    text = str(value or "").strip()
    if len(text) <= max_chars:
        return text
    return text[:max_chars] + "..."
