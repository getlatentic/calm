from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any

from app.domains.lesson_generator.textbook import (
    build_record_catalog,
    build_rlm_subtopic_corpus,
    normalize_textbook_records,
)


@dataclass(frozen=True)
class PreparedGenerationInputs:
    scope_context: dict[str, Any]
    curriculum_objectives: list[dict[str, Any]]
    curriculum_context: dict[str, Any]
    textbook_records: list[dict[str, Any]]
    record_catalog: list[dict[str, Any]]
    subtopic_corpus: list[dict[str, Any]]
    kc_derivation_manifest: dict[str, Any]
    evidence_selection_strategy: str


def build_curriculum_objectives(
    session_context: dict[str, Any],
    curriculum_context: dict[str, Any],
) -> list[dict[str, Any]]:
    source_objectives = curriculum_context.get("curriculum_objectives") or []
    normalized: list[dict[str, Any]] = []

    for index, item in enumerate(source_objectives, start=1):
        if isinstance(item, dict):
            objective_text = str(item.get("objective_text") or "").strip()
            curriculum_objective_id = str(
                item.get("curriculum_objective_id") or f"cur_obj{index:02d}"
            ).strip()
            objective_order = item.get("objective_order") or index
        else:
            objective_text = str(item or "").strip()
            curriculum_objective_id = f"cur_obj{index:02d}"
            objective_order = index
        if not objective_text:
            continue
        normalized.append(
            {
                "curriculum_objective_id": curriculum_objective_id,
                "objective_text": objective_text,
                "objective_order": objective_order,
            }
        )

    if normalized:
        return normalized

    fallback_objectives = (
        curriculum_context.get("performance_objectives")
        or session_context.get("session_objectives")
        or [f"Understand {session_context['subtopic']}"]
    )

    return [
        {
            "curriculum_objective_id": f"cur_obj{index:02d}",
            "objective_text": str(text).strip(),
            "objective_order": index,
        }
        for index, text in enumerate(fallback_objectives, start=1)
        if str(text).strip()
    ]


def build_scope_context(session_context: dict[str, Any]) -> dict[str, Any]:
    return {
        "subject": session_context["subject"],
        "track": session_context["track"],
        "grade": session_context["grade"],
        "term": session_context["term"],
        "week": session_context["week"],
        "theme": session_context.get("theme"),
        "topic": session_context["topic"],
        "subtopic": session_context["subtopic"],
        "duration_minutes": session_context.get("duration_minutes"),
    }


def build_kc_derivation_manifest(
    *,
    curriculum_objectives: list[dict[str, Any]],
    textbook_records: list[dict[str, Any]],
) -> dict[str, Any]:
    curriculum_objective_map = [
        {
            "curriculum_objective_id": str(item["curriculum_objective_id"]),
            "objective_text": str(item["objective_text"]),
            "objective_order": int(item["objective_order"]),
        }
        for item in sorted(
            curriculum_objectives,
            key=lambda item: int(item.get("objective_order") or 0),
        )
        if item.get("curriculum_objective_id") and item.get("objective_text")
    ]

    record_type_counts: dict[str, int] = {}
    record_ids_by_type: dict[str, list[str]] = {}
    record_ids_with_images: list[str] = []

    for record in textbook_records:
        record_id = str(record.get("record_id") or record.get("section_ref") or "").strip()
        if not record_id:
            continue

        record_type = str(record.get("record_type") or "").strip() or "unknown"
        record_type_counts[record_type] = record_type_counts.get(record_type, 0) + 1
        record_ids_by_type.setdefault(record_type, []).append(record_id)

        has_image_asset = any(
            isinstance(asset, dict)
            and str(asset.get("asset_type") or "").strip() == "image"
            and str(asset.get("src") or "").strip()
            for asset in (record.get("asset_refs") or [])
        )
        if has_image_asset:
            record_ids_with_images.append(record_id)

    return {
        "curriculum_objective_map": curriculum_objective_map,
        "textbook_inventory": {
            "total_records": len(textbook_records),
            "record_type_counts": record_type_counts,
            "record_ids_by_type": record_ids_by_type,
            "record_ids_with_images": record_ids_with_images,
        },
    }


def resolve_evidence_selection_strategy(
    requested_strategy: str | None,
    default_strategy: str,
) -> str:
    strategy = (requested_strategy or default_strategy).strip() or default_strategy
    if strategy not in {"per_kc_rlm", "global_rlm"}:
        raise ValueError(f"unsupported lesson plan evidence selection strategy: {strategy}")
    return strategy


def prepare_generation_inputs(
    *,
    session_context: dict[str, Any],
    curriculum_context: dict[str, Any],
    reference_context: list[dict[str, Any]],
    requested_strategy: str | None,
    default_strategy: str,
) -> PreparedGenerationInputs:
    curriculum_objectives = build_curriculum_objectives(session_context, curriculum_context)
    textbook_records = normalize_textbook_records(reference_context)
    if not textbook_records:
        raise ValueError("lesson_plan_generation_requires_textbook_records")

    return PreparedGenerationInputs(
        scope_context=build_scope_context(session_context),
        curriculum_objectives=curriculum_objectives,
        curriculum_context={**curriculum_context, "curriculum_objectives": curriculum_objectives},
        textbook_records=textbook_records,
        record_catalog=build_record_catalog(textbook_records),
        subtopic_corpus=build_rlm_subtopic_corpus(textbook_records),
        kc_derivation_manifest=build_kc_derivation_manifest(
            curriculum_objectives=curriculum_objectives,
            textbook_records=textbook_records,
        ),
        evidence_selection_strategy=resolve_evidence_selection_strategy(
            requested_strategy,
            default_strategy,
        ),
    )


def format_prompt_context(title: str, payload: dict | list) -> dict[str, Any]:
    context_guides = {
        "scope": {
            "purpose": (
                "Use this to understand the lesson boundary and classroom setting. "
                "It tells you what is being taught, to whom, and where the subtopic sits."
            ),
            "shape": (
                "object{subject, track, grade, term, week, theme, topic, "
                "subtopic, duration_minutes}"
            ),
            "payload_key": "scope",
            "field_meanings": {
                "subject": "the school subject for the lesson",
                "track": "the stream or track where applicable",
                "grade": "the learner level or class",
                "term": "the academic term",
                "week": "the week number in the term",
                "theme": "the curriculum theme above the topic",
                "topic": "the broader topic containing the subtopic",
                "subtopic": "the exact lesson focus",
                "duration_minutes": (
                    "the planned lesson duration from the timetable/session record"
                ),
            },
        },
        "curriculum": {
            "purpose": (
                "Use this as the instructional brief. It tells you the intended "
                "curriculum goals, "
                "classroom activities, prior knowledge, and assessment expectations."
            ),
            "shape": (
                "object{curriculum_objectives[], teacher_activities[], student_activities[], "
                "instructional_materials[], evaluation_guide?, entry_behaviour?}"
            ),
            "payload_key": "curriculum",
            "field_meanings": {
                "curriculum_objectives": (
                    "the formal curriculum objectives that constrain the lesson"
                ),
                "teacher_activities": (
                    "teacher moves already suggested by the scheme or curriculum data"
                ),
                "student_activities": (
                    "learner actions already suggested by the scheme or curriculum data"
                ),
                "instructional_materials": "teaching materials already associated with the lesson",
                "evaluation_guide": "notes or prompts about how the lesson is assessed",
                "entry_behaviour": (
                    "prior knowledge learners are expected to bring into the lesson"
                ),
            },
        },
        "textbook_records": {
            "purpose": (
                "Use this as the expert source for the selected subtopic. Read it "
                "like a teacher to see what the textbook actually covers, how it "
                "explains ideas, what examples it gives, "
                "what exercises it offers, and whether visuals are available."
            ),
            "shape": (
                "array<object{record_id, title, record_type, section_ref, heading_path, "
                "source_html_path, source_anchor_id, retrieval_text, "
                "content_excerpt, image_asset_count}>"
            ),
            "payload_key": "textbook_records",
            "field_meanings": {
                "record_id": "the stable id you must reuse when citing textbook support",
                "title": "the source chapter or section title",
                "record_type": (
                    "the instructional role of the record such as exposition, "
                    "worked example, or exercise"
                ),
                "section_ref": (
                    "the source section or chunk reference shown to users in "
                    "references"
                ),
                "heading_path": "the textbook heading hierarchy for local context",
                "source_html_path": "the source page path for grounding",
                "source_anchor_id": "the source anchor for grounding",
                "retrieval_text": (
                    "the main searchable text extracted from the textbook chunk"
                ),
                "content_excerpt": "a compact excerpt of the underlying content",
                "image_asset_count": (
                    "how many grounded image assets are linked to this record"
                ),
            },
        },
        "record_catalog": {
            "purpose": (
                "Use this as the allowed id registry. Any record ids you return "
                "must be copied exactly "
                "from here. This is a safety list, not additional teaching content."
            ),
            "shape": (
                "array<object{record_id, title, record_type, section_ref, source_html_path, "
                "source_anchor_id, has_image_asset}>"
            ),
            "payload_key": "record_catalog",
            "field_meanings": {
                "record_id": "the only exact id value you may return",
                "title": "a human-readable label for the record",
                "record_type": "the role of the record in the textbook",
                "section_ref": "the source section reference",
                "source_html_path": "the source page path",
                "source_anchor_id": "the source anchor id",
                "has_image_asset": (
                    "whether the record has at least one grounded image asset"
                ),
            },
        },
        "kc_derivation_manifest": {
            "purpose": (
                "Use this as the shape-only guide for KC derivation. It tells you which curriculum "
                "objectives exist and what textbook inventory is available before you inspect raw "
                "textbook content."
            ),
            "shape": (
                "object{curriculum_objective_map[], textbook_inventory{total_records, "
                "record_type_counts, record_ids_by_type, record_ids_with_images}}"
            ),
            "payload_key": "kc_derivation_manifest",
            "field_meanings": {
                "curriculum_objective_map": (
                    "ordered curriculum objectives that constrain KC derivation"
                ),
                "textbook_inventory": (
                    "shape-only summary of available textbook support without raw excerpts"
                ),
            },
        },
    }
    guide = context_guides.get(title)
    if not guide:
        return {
            "_context_name": title,
            "purpose": "Context payload",
            "shape": "unknown",
            "field_meanings": {},
            title: payload,
        }
    return {
        "_context_name": title,
        "purpose": guide["purpose"],
        "shape": guide["shape"],
        "field_meanings": guide["field_meanings"],
        guide["payload_key"]: payload,
    }


def compact_json_preview(value: Any, *, max_chars: int = 4000) -> str:
    try:
        text = json.dumps(value, ensure_ascii=True)
    except TypeError:
        text = repr(value)
    if len(text) <= max_chars:
        return text
    return text[:max_chars] + "...<truncated>"


def build_run_metadata(
    *,
    model_name: str,
    generated_at: str,
    inputs: PreparedGenerationInputs,
    final_writer_mode: str,
    dspy_status_logging: bool,
    rlm_verbose: bool,
    rlm_max_iterations: int,
    rlm_max_llm_calls: int,
    rlm_sub_model: str | None,
) -> dict[str, Any]:
    return {
        "model": model_name,
        "generated_at": generated_at,
        "prompt_inputs": {
            "scope_context": inputs.scope_context,
            "curriculum_context": inputs.curriculum_context,
            "textbook_records": inputs.textbook_records,
            "record_catalog": inputs.record_catalog,
            "kc_derivation_manifest": inputs.kc_derivation_manifest,
            "evidence_selection_strategy": inputs.evidence_selection_strategy,
            "final_writer_mode": final_writer_mode,
            "dspy_status_logging": dspy_status_logging,
            "rlm_verbose": rlm_verbose,
            "rlm_max_iterations": rlm_max_iterations,
            "rlm_max_llm_calls": rlm_max_llm_calls,
            "rlm_sub_model": rlm_sub_model or None,
        },
    }
