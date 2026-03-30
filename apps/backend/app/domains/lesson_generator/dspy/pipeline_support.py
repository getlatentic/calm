from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any, TypeVar

from pydantic import BaseModel

from app.domains.lesson_generator.schemas.session_plan import (
    CandidateKC,
    CandidateKCPlan,
    CoreStepBlueprint,
    LessonPlanObjective,
    StepEvidencePlan,
    StepEvidencePlanningOutput,
    required_block_types_for_kc,
)
from app.domains.lesson_generator.textbook import textbook_record_id

ModelT = TypeVar("ModelT", bound=BaseModel)


@dataclass(frozen=True)
class LessonStructure:
    objectives: list[LessonPlanObjective]
    blueprints: list[CoreStepBlueprint]
    objectives_by_id: dict[str, LessonPlanObjective]
    kcs_by_objective_id: dict[str, CandidateKC]


CONCEPT_SUPPORT_TYPES = {"definition", "exposition", "summary", "note"}
MODELING_FALLBACK_TYPES = {"exercise_item"}
MODELING_SUPPORT_TYPES = {"worked_example", *MODELING_FALLBACK_TYPES}
PRACTICE_SUPPORT_TYPES = {"exercise_block", "exercise_item"}
SUPPORT_RECORD_TYPE_PRIORITY = {
    "definition": 0,
    "exposition": 1,
    "summary": 2,
    "note": 3,
    "worked_example": 4,
    "exercise_block": 5,
    "exercise_item": 6,
}
SUPPORT_TOKEN_RE = re.compile(r"[a-z0-9]+")
SUPPORT_STOPWORDS = {
    "and",
    "for",
    "from",
    "into",
    "that",
    "the",
    "their",
    "them",
    "this",
    "with",
}


def build_rlm_runtime_options(
    *,
    rlm_max_iterations: int,
    rlm_max_llm_calls: int,
    rlm_verbose: bool,
    rlm_tools: list[Any] | None = None,
    rlm_sub_lm: Any | None = None,
) -> dict[str, Any]:
    options: dict[str, Any] = {
        "max_iterations": rlm_max_iterations,
        "max_llm_calls": rlm_max_llm_calls,
        "verbose": rlm_verbose,
    }
    if rlm_tools:
        options["tools"] = rlm_tools
    if rlm_sub_lm is not None:
        options["sub_lm"] = rlm_sub_lm
    return options


def context_payload(context: dict[str, Any]) -> Any:
    """Return the primary payload object from a self-describing context envelope."""
    if not isinstance(context, dict):
        return context
    for key in context:
        if key in {"_context_name", "purpose", "shape", "field_meanings"}:
            continue
        return context[key]
    return {}


def context_payload_keys(context: dict[str, Any]) -> list[str]:
    """Return top-level keys of the envelope payload for quick inspection in RLM."""
    payload = context_payload(context)
    if isinstance(payload, dict):
        return sorted(str(key) for key in payload.keys())
    if isinstance(payload, list):
        return ["<list>"]
    return ["<scalar>"]


def curriculum_objective_ids(curriculum_context: dict[str, Any]) -> list[str]:
    """Return valid curriculum objective ids from the curriculum context."""
    payload = context_payload(curriculum_context)
    if not isinstance(payload, dict):
        return []
    objectives = payload.get("curriculum_objectives")
    if not isinstance(objectives, list):
        return []
    ids: list[str] = []
    for objective in objectives:
        if not isinstance(objective, dict):
            continue
        objective_id = str(objective.get("curriculum_objective_id") or "").strip()
        if objective_id and objective_id not in ids:
            ids.append(objective_id)
    return ids


def curriculum_objective_map(curriculum_context: dict[str, Any]) -> list[dict[str, Any]]:
    """Return ordered curriculum objectives from the curriculum context envelope."""
    payload = context_payload(curriculum_context)
    if not isinstance(payload, dict):
        return []
    objectives = payload.get("curriculum_objectives")
    if not isinstance(objectives, list):
        return []
    normalized: list[dict[str, Any]] = []
    for objective in objectives:
        if not isinstance(objective, dict):
            continue
        objective_id = str(objective.get("curriculum_objective_id") or "").strip()
        objective_text = str(objective.get("objective_text") or "").strip()
        if not objective_id or not objective_text:
            continue
        normalized.append(
            {
                "curriculum_objective_id": objective_id,
                "objective_text": objective_text,
                "objective_order": int(objective.get("objective_order") or len(normalized) + 1),
            }
        )
    return sorted(normalized, key=lambda item: item["objective_order"])


def record_ids(record_catalog: dict[str, Any]) -> list[str]:
    """Return valid textbook record ids from the record catalog envelope."""
    payload = context_payload(record_catalog)
    if not isinstance(payload, list):
        return []
    ids: list[str] = []
    for item in payload:
        if not isinstance(item, dict):
            continue
        record_id = str(item.get("record_id") or "").strip()
        if record_id and record_id not in ids:
            ids.append(record_id)
    return ids


def record_type_counts(subtopic_corpus: dict[str, Any]) -> dict[str, int]:
    """Return counts of textbook records by record_type."""
    payload = context_payload(subtopic_corpus)
    if not isinstance(payload, list):
        return {}
    counts: dict[str, int] = {}
    for item in payload:
        if not isinstance(item, dict):
            continue
        record_type = str(item.get("record_type") or "").strip() or "unknown"
        counts[record_type] = counts.get(record_type, 0) + 1
    return counts


def record_ids_by_type(
    subtopic_corpus: dict[str, Any],
    record_types: list[str] | None = None,
) -> dict[str, list[str]]:
    """Return textbook record ids grouped by record_type."""
    payload = context_payload(subtopic_corpus)
    if not isinstance(payload, list):
        return {}
    allowed_types = {
        str(record_type).strip().lower()
        for record_type in (record_types or [])
        if str(record_type).strip()
    }
    ids_by_type: dict[str, list[str]] = {}
    for item in payload:
        if not isinstance(item, dict):
            continue
        record_type = str(item.get("record_type") or "").strip() or "unknown"
        normalized_type = record_type.lower()
        if allowed_types and normalized_type not in allowed_types:
            continue
        record_id = textbook_record_id(item)
        if not record_id:
            continue
        ids_by_type.setdefault(record_type, []).append(record_id)
    return ids_by_type


def records_by_type(
    subtopic_corpus: dict[str, Any], record_type: str, limit: int = 20
) -> list[dict[str, Any]]:
    """Return textbook records filtered by record_type from the subtopic corpus envelope."""
    payload = context_payload(subtopic_corpus)
    if not isinstance(payload, list):
        return []
    normalized_type = str(record_type or "").strip().lower()
    if not normalized_type:
        return []
    matched: list[dict[str, Any]] = []
    for item in payload:
        if not isinstance(item, dict):
            continue
        current_type = str(item.get("record_type") or "").strip().lower()
        if current_type != normalized_type:
            continue
        matched.append(item)
        if len(matched) >= max(1, int(limit)):
            break
    return matched


def build_rlm_tools() -> list[Any]:
    """Return helper tools exposed to RLM for quick context navigation."""
    return [
        context_payload,
        context_payload_keys,
        curriculum_objective_ids,
        curriculum_objective_map,
        record_ids,
        record_type_counts,
        record_ids_by_type,
        records_by_type,
    ]


def read_model_object(value: Any, *, label: str) -> dict[str, Any]:
    if isinstance(value, BaseModel):
        value = value.model_dump()
    elif isinstance(value, str):
        value = json.loads(value)
    if not isinstance(value, dict):
        raise ValueError(f"{label} is not an object")
    return value


def read_validated_model(
    value: Any,
    *,
    label: str,
    model_type: type[ModelT],
) -> ModelT:
    """Parse an LLM payload as a concrete Pydantic model."""
    return model_type.model_validate(read_model_object(value, label=label))


def render_prompt_value(value: Any) -> str:
    return json.dumps(value, indent=2) if not isinstance(value, str) else value


def compress_knowledge_components(
    candidate_kcs: list[CandidateKC],
    *,
    max_kcs: int = 4,
) -> list[CandidateKC]:
    compressed = list(candidate_kcs)
    if not compressed:
        raise ValueError("kc_plan produced no candidate_kcs")

    merge_index = 1
    while len(compressed) > max_kcs:
        merged = False
        for index in range(len(compressed) - 1):
            if not can_merge_adjacent_kcs(compressed[index], compressed[index + 1]):
                continue
            merged_kc = merge_adjacent_kcs(
                compressed[index],
                compressed[index + 1],
                merged_index=merge_index,
            )
            compressed = [*compressed[:index], merged_kc, *compressed[index + 2 :]]
            merge_index += 1
            merged = True
            break
        if merged:
            continue
        merged_kc = merge_adjacent_kcs(
            compressed[-2],
            compressed[-1],
            merged_index=merge_index,
        )
        compressed = [*compressed[:-2], merged_kc]
        merge_index += 1

    return compressed


def can_merge_adjacent_kcs(first: CandidateKC, second: CandidateKC) -> bool:
    if first.curriculum_objective_id != second.curriculum_objective_id:
        return False

    pair = {first.kc_type, second.kc_type}
    if first.kc_type == second.kc_type:
        return True
    if pair in ({"concept", "representation"}, {"procedure", "representation"}):
        return True

    return bool(set(first.supporting_record_ids) & set(second.supporting_record_ids))


def merge_adjacent_kcs(
    first: CandidateKC, second: CandidateKC, *, merged_index: int
) -> CandidateKC:
    pair = {first.kc_type, second.kc_type}
    if pair == {"procedure", "representation"}:
        kc_type = "procedure"
    elif pair == {"concept", "representation"}:
        kc_type = "concept"
    else:
        kc_type = first.kc_type

    objective_text = first.objective_text.strip()
    second_text = second.objective_text.strip()
    if second_text and second_text.lower() not in objective_text.lower():
        objective_text = f"{objective_text}; {second_text}"

    merged_ids: list[str] = []
    for record_id in [*first.supporting_record_ids, *second.supporting_record_ids]:
        if record_id and record_id not in merged_ids:
            merged_ids.append(record_id)

    ordering_notes = (
        "; ".join(
            note
            for note in [first.ordering_notes, second.ordering_notes]
            if isinstance(note, str) and note.strip()
        )
        or None
    )

    kc_focus = first.kc_focus.strip()
    second_focus = second.kc_focus.strip()
    if second_focus and second_focus.lower() not in kc_focus.lower():
        kc_focus = f"{kc_focus}; {second_focus}"

    source_form = (
        first.source_form
        if (first.source_form or "").strip() == (second.source_form or "").strip()
        else None
    )
    target_form = (
        first.target_form
        if (first.target_form or "").strip() == (second.target_form or "").strip()
        else None
    )

    return CandidateKC.model_validate(
        {
            "kc_id": f"kc{merged_index:02d}",
            "kc_type": kc_type,
            "objective_text": objective_text,
            "curriculum_objective_id": first.curriculum_objective_id,
            "kc_focus": kc_focus,
            "source_form": source_form,
            "target_form": target_form,
            "supporting_record_ids": merged_ids,
            "ordering_notes": ordering_notes,
        }
    )


def build_lesson_structure_from_kcs(
    candidate_kcs: list[CandidateKC],
    *,
    curriculum_objectives: list[dict[str, Any]],
) -> LessonStructure:
    curriculum_by_id = {
        str(item["curriculum_objective_id"]): item
        for item in curriculum_objectives
        if item.get("curriculum_objective_id")
    }

    objectives: list[LessonPlanObjective] = []
    blueprints: list[CoreStepBlueprint] = []
    kcs_by_objective_id: dict[str, CandidateKC] = {}
    for index, kc in enumerate(candidate_kcs, start=1):
        curriculum_objective = curriculum_by_id.get(kc.curriculum_objective_id)
        if curriculum_objective is None:
            raise ValueError(
                f"kc_plan references unknown curriculum objective: {kc.curriculum_objective_id}"
            )
        lesson_objective_id = f"lop{index:02d}"
        objectives.append(
            LessonPlanObjective.model_validate(
                {
                    "lesson_objective_id": lesson_objective_id,
                    "objective_text": kc.objective_text,
                    "objective_order": index,
                    "curriculum_objective_id": kc.curriculum_objective_id,
                    "curriculum_objective_text": curriculum_objective["objective_text"],
                    "kc_type": kc.kc_type,
                    "kc_focus": kc.kc_focus,
                    "source_form": kc.source_form,
                    "target_form": kc.target_form,
                }
            )
        )
        blueprints.append(
            CoreStepBlueprint.model_validate(
                {
                    "step_id": f"step{index:02d}",
                    "lesson_objective_id": lesson_objective_id,
                    "kc_type": kc.kc_type,
                    "required_block_types": required_block_types_for_kc(kc.kc_type),
                }
            )
        )
        kcs_by_objective_id[lesson_objective_id] = kc

    return LessonStructure(
        objectives=objectives,
        blueprints=blueprints,
        objectives_by_id={item.lesson_objective_id: item for item in objectives},
        kcs_by_objective_id=kcs_by_objective_id,
    )


def build_lesson_structure_from_payload(
    *,
    lesson_plan_objectives: list[dict[str, Any]],
    core_step_blueprints: list[dict[str, Any]],
    resolved_kcs: list[dict[str, Any]] | None = None,
) -> LessonStructure:
    objectives = [LessonPlanObjective.model_validate(item) for item in lesson_plan_objectives]
    blueprints = [CoreStepBlueprint.model_validate(item) for item in core_step_blueprints]
    kcs_by_objective_id: dict[str, CandidateKC] = {}
    if resolved_kcs is not None:
        normalized_kcs = [CandidateKC.model_validate(item) for item in resolved_kcs]
        if len(normalized_kcs) != len(objectives):
            raise ValueError(
                "resolved_kcs must align one-to-one with lesson_plan_objectives"
            )
        kcs_by_objective_id = {
            objective.lesson_objective_id: kc
            for objective, kc in zip(objectives, normalized_kcs, strict=True)
        }
    return LessonStructure(
        objectives=objectives,
        blueprints=blueprints,
        objectives_by_id={item.lesson_objective_id: item for item in objectives},
        kcs_by_objective_id=kcs_by_objective_id,
    )


def index_step_evidence_plans(payload: Any, *, label: str) -> dict[str, StepEvidencePlan]:
    planning_output = read_validated_model(
        payload,
        label=label,
        model_type=StepEvidencePlanningOutput,
    )
    return {
        evidence_plan.lesson_objective_id: evidence_plan
        for evidence_plan in planning_output.evidence_plans
    }


def select_textbook_records(
    selected_ids: list[str],
    textbook_records: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    record_map = {textbook_record_id(record): record for record in textbook_records}
    selected: list[dict[str, Any]] = []
    for record_id in selected_ids:
        record = record_map.get(record_id)
        if record is not None:
            selected.append(record)
    return selected


def ensure_candidate_kcs_match_inputs(
    candidate_kc_plan: CandidateKCPlan,
    *,
    curriculum_objectives: list[dict[str, Any]],
    record_catalog: dict[str, Any],
) -> None:
    valid_objective_ids = {
        str(item.get("curriculum_objective_id") or "").strip()
        for item in curriculum_objectives
        if item.get("curriculum_objective_id")
    }
    valid_record_ids = set(record_ids(record_catalog))

    for candidate_kc in candidate_kc_plan.candidate_kcs:
        if candidate_kc.curriculum_objective_id not in valid_objective_ids:
            raise ValueError(
                "kc_plan references unknown curriculum objective: "
                f"{candidate_kc.curriculum_objective_id}"
            )
        for record_id in candidate_kc.supporting_record_ids:
            if record_id not in valid_record_ids:
                raise ValueError(f"kc_plan references unknown supporting record_id: {record_id}")


def _record_has_grounded_image(record: dict[str, Any]) -> bool:
    if bool(record.get("has_image_asset")):
        return True
    try:
        if int(record.get("image_asset_count") or 0) > 0:
            return True
    except (TypeError, ValueError):
        pass
    return any(
        isinstance(asset, dict) and str(asset.get("asset_type") or "").strip() == "image"
        for asset in record.get("asset_refs") or []
    )


def _kc_support_inventory(
    candidate_kc: CandidateKC,
    textbook_records: list[dict[str, Any]],
) -> dict[str, list[str]]:
    record_map = {
        textbook_record_id(record): record
        for record in textbook_records
        if textbook_record_id(record)
    }
    support_ids = [
        record_id
        for record_id in candidate_kc.supporting_record_ids
        if record_id in record_map
    ]

    def ids_for_types(*allowed_types: str) -> list[str]:
        return [
            record_id
            for record_id in support_ids
            if str(record_map[record_id].get("record_type") or "").strip() in allowed_types
        ]

    return {
        "support_ids": support_ids,
        "concept_ids": ids_for_types(*sorted(CONCEPT_SUPPORT_TYPES)),
        "worked_example_ids": ids_for_types("worked_example"),
        "exercise_item_ids": ids_for_types("exercise_item"),
        "exercise_block_ids": ids_for_types("exercise_block"),
        "practice_ids": ids_for_types(*sorted(PRACTICE_SUPPORT_TYPES)),
        "visual_ids": [
            record_id
            for record_id in support_ids
            if _record_has_grounded_image(record_map[record_id])
        ],
    }


def _record_search_text(record: dict[str, Any]) -> str:
    parts = [
        str(record.get("title") or ""),
        str(record.get("retrieval_text") or ""),
        str(record.get("content_excerpt") or ""),
        str(record.get("content") or ""),
        str(record.get("section_ref") or ""),
    ]
    heading_path = record.get("heading_path")
    if isinstance(heading_path, dict):
        parts.extend(str(value or "") for value in heading_path.values())
    return " ".join(part for part in parts if part).strip()


def _support_search_terms(candidate_kc: CandidateKC) -> set[str]:
    parts = [
        candidate_kc.kc_focus,
        candidate_kc.objective_text,
        candidate_kc.source_form,
        candidate_kc.target_form,
    ]
    return {
        token
        for part in parts
        for token in SUPPORT_TOKEN_RE.findall(str(part or "").lower())
        if len(token) > 2 and token not in SUPPORT_STOPWORDS
    }


def _supplement_candidate_kc_support_ids(
    candidate_kc: CandidateKC,
    *,
    textbook_records: list[dict[str, Any]],
) -> CandidateKC:
    record_map = {
        textbook_record_id(record): record
        for record in textbook_records
        if textbook_record_id(record)
    }
    support_ids = [
        record_id
        for record_id in candidate_kc.supporting_record_ids
        if record_id in record_map
    ]
    support_terms = _support_search_terms(candidate_kc)

    def record_overlap(record: dict[str, Any]) -> tuple[int, int]:
        record_text_terms = {
            token
            for token in SUPPORT_TOKEN_RE.findall(_record_search_text(record).lower())
            if len(token) > 2 and token not in SUPPORT_STOPWORDS
        }
        title_terms = {
            token
            for token in SUPPORT_TOKEN_RE.findall(str(record.get("title") or "").lower())
            if len(token) > 2 and token not in SUPPORT_STOPWORDS
        }
        return (
            len(support_terms & record_text_terms),
            len(support_terms & title_terms),
        )

    ranked_records = sorted(
        record_map.values(),
        key=lambda record: (
            -record_overlap(record)[0],
            -record_overlap(record)[1],
            SUPPORT_RECORD_TYPE_PRIORITY.get(str(record.get("record_type") or ""), 99),
            textbook_record_id(record),
        ),
    )

    def add_support_record(*allowed_types: str) -> None:
        allowed_type_set = set(allowed_types)
        for record in ranked_records:
            record_id = textbook_record_id(record)
            record_type = str(record.get("record_type") or "").strip()
            if not record_id or record_id in support_ids or record_type not in allowed_type_set:
                continue
            support_ids.append(record_id)
            return

    inventory = _kc_support_inventory(
        candidate_kc.model_copy(update={"supporting_record_ids": support_ids}),
        textbook_records,
    )
    if not inventory["concept_ids"]:
        add_support_record(*sorted(CONCEPT_SUPPORT_TYPES))
        inventory = _kc_support_inventory(
            candidate_kc.model_copy(update={"supporting_record_ids": support_ids}),
            textbook_records,
        )

    if candidate_kc.kc_type in {"procedure", "representation"}:
        if not (inventory["worked_example_ids"] or inventory["exercise_item_ids"]):
            add_support_record("worked_example", "exercise_item")
            inventory = _kc_support_inventory(
                candidate_kc.model_copy(update={"supporting_record_ids": support_ids}),
                textbook_records,
            )
        if not inventory["practice_ids"]:
            add_support_record("exercise_block", "exercise_item")

    return candidate_kc.model_copy(update={"supporting_record_ids": support_ids})


def normalize_candidate_kcs_for_support(
    candidate_kcs: list[CandidateKC],
    *,
    textbook_records: list[dict[str, Any]],
) -> list[CandidateKC]:
    normalized: list[CandidateKC] = []
    for candidate_kc in candidate_kcs:
        candidate_kc = _supplement_candidate_kc_support_ids(
            candidate_kc,
            textbook_records=textbook_records,
        )
        inventory = _kc_support_inventory(candidate_kc, textbook_records)
        if candidate_kc.kc_type not in {"procedure", "representation"}:
            normalized.append(candidate_kc)
            continue
        has_concept_support = bool(inventory["concept_ids"])
        has_modeling_support = bool(
            inventory["worked_example_ids"] or inventory["exercise_item_ids"]
        )
        has_practice_support = bool(inventory["practice_ids"])
        if has_concept_support and not (has_modeling_support and has_practice_support):
            normalized.append(candidate_kc.model_copy(update={"kc_type": "concept"}))
            continue
        normalized.append(candidate_kc)
    return normalized


def build_supported_evidence_plan(
    *,
    lesson_objective: LessonPlanObjective,
    candidate_kc: CandidateKC,
    textbook_records: list[dict[str, Any]],
) -> StepEvidencePlan | None:
    inventory = _kc_support_inventory(candidate_kc, textbook_records)
    concept_record_ids = inventory["concept_ids"][:1]
    visual_record_ids = inventory["visual_ids"][:1]

    if lesson_objective.kc_type == "concept":
        if not concept_record_ids:
            return None
        selected_record_ids = list(
            dict.fromkeys([*concept_record_ids, *visual_record_ids])
        )
        return StepEvidencePlan.model_validate(
            {
                "lesson_objective_id": lesson_objective.lesson_objective_id,
                "selected_record_ids": selected_record_ids,
                "concept_record_ids": concept_record_ids,
                "visual_record_ids": visual_record_ids,
            }
        )

    modeling_candidates = (
        inventory["worked_example_ids"] or inventory["exercise_item_ids"]
    )
    practice_candidates = (
        inventory["exercise_block_ids"] or inventory["exercise_item_ids"]
    )
    if not concept_record_ids or not modeling_candidates or not practice_candidates:
        return None

    modeling_record_ids = modeling_candidates[:1]
    remaining_practice_ids = [
        record_id
        for record_id in practice_candidates
        if record_id not in modeling_record_ids
    ]
    practice_record_ids = (remaining_practice_ids or practice_candidates)[:1]
    selected_record_ids = list(
        dict.fromkeys(
            [
                *concept_record_ids,
                *modeling_record_ids,
                *practice_record_ids,
                *visual_record_ids,
            ]
        )
    )
    return StepEvidencePlan.model_validate(
        {
            "lesson_objective_id": lesson_objective.lesson_objective_id,
            "selected_record_ids": selected_record_ids,
            "concept_record_ids": concept_record_ids,
            "modeling_record_ids": modeling_record_ids,
            "practice_record_ids": practice_record_ids,
            "visual_record_ids": [
                record_id for record_id in visual_record_ids if record_id in selected_record_ids
            ],
        }
    )


def ensure_evidence_matches_objective(
    evidence_plan: StepEvidencePlan,
    *,
    lesson_objective: LessonPlanObjective,
    textbook_records: list[dict[str, Any]],
    candidate_kc: CandidateKC | None = None,
) -> None:
    record_map = {
        textbook_record_id(record): record
        for record in textbook_records
        if textbook_record_id(record)
    }
    valid_ids = set(record_map)
    for record_id in evidence_plan.selected_record_ids:
        if record_id not in valid_ids:
            raise ValueError(f"step evidence plan references unknown record_id: {record_id}")

    support_ids = (
        set(candidate_kc.supporting_record_ids) if candidate_kc is not None else valid_ids
    )
    invalid_support_ids = [
        record_id
        for record_id in evidence_plan.selected_record_ids
        if record_id not in support_ids
    ]
    if invalid_support_ids:
        raise ValueError(
            "step evidence plan selected_record_ids must stay within KC supporting_record_ids: "
            f"{invalid_support_ids}"
        )

    def record_type_for(record_id: str) -> str:
        return str(record_map.get(record_id, {}).get("record_type") or "").strip()

    def ensure_record_types(
        group_name: str,
        record_ids: list[str],
        allowed_types: set[str],
    ) -> None:
        for record_id in record_ids:
            record_type = record_type_for(record_id)
            if record_type not in allowed_types:
                raise ValueError(
                    f"{group_name} must use record types {sorted(allowed_types)}: {record_id}"
                )

    ensure_record_types(
        "concept_record_ids",
        evidence_plan.concept_record_ids,
        {"definition", "exposition", "summary", "note"},
    )
    ensure_record_types(
        "practice_record_ids",
        evidence_plan.practice_record_ids,
        {"exercise_block", "exercise_item"},
    )

    support_record_types = {
        record_id: record_type_for(record_id)
        for record_id in support_ids
        if record_id in record_map
    }
    worked_example_support_ids = [
        record_id
        for record_id, record_type in support_record_types.items()
        if record_type == "worked_example"
    ]
    exercise_item_support_ids = [
        record_id
        for record_id, record_type in support_record_types.items()
        if record_type == "exercise_item"
    ]

    if lesson_objective.kc_type == "concept":
        if not evidence_plan.concept_record_ids:
            raise ValueError("concept lesson objectives require concept_record_ids")
        if evidence_plan.modeling_record_ids:
            raise ValueError("concept lesson objectives must not define modeling_record_ids")
        return

    if lesson_objective.kc_type == "procedure":
        if not evidence_plan.concept_record_ids:
            raise ValueError("procedure lesson objectives require concept_record_ids")
        if not evidence_plan.modeling_record_ids:
            raise ValueError("procedure lesson objectives require modeling_record_ids")
        if not evidence_plan.practice_record_ids:
            raise ValueError("procedure lesson objectives require practice_record_ids")
        if worked_example_support_ids:
            invalid_modeling_ids = [
                record_id
                for record_id in evidence_plan.modeling_record_ids
                if record_id not in worked_example_support_ids
            ]
            if invalid_modeling_ids:
                raise ValueError(
                    "procedure modeling_record_ids must come from worked_example support: "
                    f"{invalid_modeling_ids}"
                )
        elif exercise_item_support_ids:
            invalid_modeling_ids = [
                record_id
                for record_id in evidence_plan.modeling_record_ids
                if record_id not in exercise_item_support_ids
            ]
            if invalid_modeling_ids:
                raise ValueError(
                    "procedure modeling_record_ids must come from exercise_item support "
                    f"when no worked_example exists: {invalid_modeling_ids}"
                )
        else:
            raise ValueError("procedure lesson objectives require modeling support in KC records")
        return

    if lesson_objective.kc_type == "representation":
        if not evidence_plan.concept_record_ids:
            raise ValueError("representation lesson objectives require concept_record_ids")
        if not evidence_plan.modeling_record_ids:
            raise ValueError("representation lesson objectives require modeling_record_ids")
        if not evidence_plan.practice_record_ids:
            raise ValueError("representation lesson objectives require practice_record_ids")
        if worked_example_support_ids:
            invalid_modeling_ids = [
                record_id
                for record_id in evidence_plan.modeling_record_ids
                if record_id not in worked_example_support_ids
            ]
            if invalid_modeling_ids:
                raise ValueError(
                    "representation modeling_record_ids must come from worked_example support: "
                    f"{invalid_modeling_ids}"
                )
        elif exercise_item_support_ids:
            invalid_modeling_ids = [
                record_id
                for record_id in evidence_plan.modeling_record_ids
                if record_id not in exercise_item_support_ids
            ]
            if invalid_modeling_ids:
                raise ValueError(
                    "representation modeling_record_ids must come from exercise_item support "
                    f"when no worked_example exists: {invalid_modeling_ids}"
                )
        else:
            raise ValueError(
                "representation lesson objectives require modeling support in KC records"
            )


def summarize_evidence_bundle(
    *,
    lesson_objective_id: str,
    evidence_bundle: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "lesson_objective_id": lesson_objective_id,
        "records": [
            {
                "title": item.get("title"),
                "section_ref": item.get("section_ref"),
                "record_type": item.get("record_type"),
                "asset_refs": item.get("asset_refs"),
            }
            for item in evidence_bundle
        ],
    }
