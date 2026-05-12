from __future__ import annotations

import json
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import TypeVar, cast

from pydantic import BaseModel

from app.domains.artefacts.types.lesson_plan.drafting.domain.textbook import textbook_record_id
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    CandidateKC,
    CoreStepBlueprint,
    LessonPlanObjective,
    StepEvidencePlan,
    required_block_types_for_kc,
)
from app.shared.json_types import JsonObject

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


def _object_list(value: object) -> list[object]:
    if not isinstance(value, list):
        return []
    return cast(list[object], value)


def _record_object(record: Mapping[str, object]) -> JsonObject:
    return cast(JsonObject, dict(record))


def read_model_object(value: object, *, label: str) -> JsonObject:
    if isinstance(value, BaseModel):
        value = value.model_dump()
    elif isinstance(value, str):
        value = json.loads(value)
    if not isinstance(value, dict):
        raise ValueError(f"{label} is not an object")
    return cast(JsonObject, value)


def read_validated_model(
    value: object,
    *,
    label: str,
    model_type: type[ModelT],
) -> ModelT:
    """Parse an LLM payload as a concrete Pydantic model."""
    return model_type.model_validate(read_model_object(value, label=label))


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
    curriculum_objectives: Sequence[Mapping[str, object]],
) -> LessonStructure:
    curriculum_by_id = {
        str(item["curriculum_objective_id"]): _record_object(item)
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


def select_textbook_records(
    selected_ids: list[str],
    textbook_records: Sequence[Mapping[str, object]],
) -> list[JsonObject]:
    record_map = {textbook_record_id(record): _record_object(record) for record in textbook_records}
    selected: list[JsonObject] = []
    for record_id in selected_ids:
        record = record_map.get(record_id)
        if record is not None:
            selected.append(record)
    return selected


def _record_has_grounded_image(record: JsonObject) -> bool:
    if bool(record.get("has_image_asset")):
        return True
    count_value = record.get("image_asset_count")
    if isinstance(count_value, (int, float, str)):
        try:
            if int(count_value) > 0:
                return True
        except (TypeError, ValueError):
            pass
    return any(
        isinstance(raw_asset, dict)
        and str(cast(JsonObject, raw_asset).get("asset_type") or "").strip() == "image"
        for raw_asset in _object_list(record.get("asset_refs"))
    )


def _kc_support_inventory(
    candidate_kc: CandidateKC,
    textbook_records: Sequence[Mapping[str, object]],
) -> dict[str, list[str]]:
    record_map = {
        textbook_record_id(record): _record_object(record)
        for record in textbook_records
        if textbook_record_id(record)
    }
    support_ids = [
        record_id for record_id in candidate_kc.supporting_record_ids if record_id in record_map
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


def _record_search_text(record: JsonObject) -> str:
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
    textbook_records: Sequence[Mapping[str, object]],
) -> CandidateKC:
    record_map = {
        textbook_record_id(record): _record_object(record)
        for record in textbook_records
        if textbook_record_id(record)
    }
    support_ids = [
        record_id for record_id in candidate_kc.supporting_record_ids if record_id in record_map
    ]
    support_terms = _support_search_terms(candidate_kc)

    def record_overlap(record: JsonObject) -> tuple[int, int]:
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
    textbook_records: Sequence[Mapping[str, object]],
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
    textbook_records: Sequence[Mapping[str, object]],
) -> StepEvidencePlan | None:
    inventory = _kc_support_inventory(candidate_kc, textbook_records)
    concept_record_ids = inventory["concept_ids"][:1]
    visual_record_ids = inventory["visual_ids"][:1]

    if lesson_objective.kc_type == "concept":
        if not concept_record_ids:
            return None
        selected_record_ids = list(dict.fromkeys([*concept_record_ids, *visual_record_ids]))
        return StepEvidencePlan.model_validate(
            {
                "lesson_objective_id": lesson_objective.lesson_objective_id,
                "selected_record_ids": selected_record_ids,
                "concept_record_ids": concept_record_ids,
                "visual_record_ids": visual_record_ids,
            }
        )

    modeling_candidates = inventory["worked_example_ids"] or inventory["exercise_item_ids"]
    practice_candidates = inventory["exercise_block_ids"] or inventory["exercise_item_ids"]
    if not concept_record_ids or not modeling_candidates or not practice_candidates:
        return None

    modeling_record_ids = modeling_candidates[:1]
    remaining_practice_ids = [
        record_id for record_id in practice_candidates if record_id not in modeling_record_ids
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
    textbook_records: list[JsonObject],
    candidate_kc: CandidateKC | None = None,
) -> None:
    record_map = _record_map_by_id(textbook_records)
    valid_ids = set(record_map)
    _assert_known_selected_records(evidence_plan, valid_ids=valid_ids)

    support_ids = set(candidate_kc.supporting_record_ids) if candidate_kc is not None else valid_ids
    _assert_selected_records_within_support(evidence_plan, support_ids=support_ids)
    _assert_evidence_record_type_groups(evidence_plan, record_map=record_map)

    worked_example_support_ids, exercise_item_support_ids = _modeling_support_candidates(
        support_ids=support_ids,
        record_map=record_map,
    )
    _assert_evidence_policy_for_kc_type(
        evidence_plan=evidence_plan,
        kc_type=lesson_objective.kc_type,
        worked_example_support_ids=worked_example_support_ids,
        exercise_item_support_ids=exercise_item_support_ids,
    )


def _record_map_by_id(textbook_records: list[JsonObject]) -> dict[str, JsonObject]:
    record_map = {
        textbook_record_id(record): record
        for record in textbook_records
        if textbook_record_id(record)
    }
    return record_map


def _assert_known_selected_records(
    evidence_plan: StepEvidencePlan,
    *,
    valid_ids: set[str],
) -> None:
    for record_id in evidence_plan.selected_record_ids:
        if record_id not in valid_ids:
            raise ValueError(f"step evidence plan references unknown record_id: {record_id}")


def _assert_selected_records_within_support(
    evidence_plan: StepEvidencePlan,
    *,
    support_ids: set[str],
) -> None:
    invalid_support_ids = [
        record_id for record_id in evidence_plan.selected_record_ids if record_id not in support_ids
    ]
    if invalid_support_ids:
        raise ValueError(
            "step evidence plan selected_record_ids must stay within KC supporting_record_ids: "
            f"{invalid_support_ids}"
        )


def _record_type_for(record_map: dict[str, JsonObject], record_id: str) -> str:
    return str(record_map.get(record_id, {}).get("record_type") or "").strip()


def _assert_record_types(
    *,
    record_map: dict[str, JsonObject],
    group_name: str,
    record_ids: list[str],
    allowed_types: set[str],
) -> None:
    for record_id in record_ids:
        record_type = _record_type_for(record_map, record_id)
        if record_type not in allowed_types:
            raise ValueError(
                f"{group_name} must use record types {sorted(allowed_types)}: {record_id}"
            )


def _assert_evidence_record_type_groups(
    evidence_plan: StepEvidencePlan,
    *,
    record_map: dict[str, JsonObject],
) -> None:
    _assert_record_types(
        record_map=record_map,
        group_name="concept_record_ids",
        record_ids=evidence_plan.concept_record_ids,
        allowed_types={"definition", "exposition", "summary", "note"},
    )
    _assert_record_types(
        record_map=record_map,
        group_name="practice_record_ids",
        record_ids=evidence_plan.practice_record_ids,
        allowed_types={"exercise_block", "exercise_item"},
    )


def _modeling_support_candidates(
    *,
    support_ids: set[str],
    record_map: dict[str, JsonObject],
) -> tuple[list[str], list[str]]:
    support_record_types = {
        record_id: _record_type_for(record_map, record_id)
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
    return worked_example_support_ids, exercise_item_support_ids


def _assert_has_required_groups(evidence_plan: StepEvidencePlan, *, kc_type: str) -> None:
    if not evidence_plan.concept_record_ids:
        raise ValueError(f"{kc_type} lesson objectives require concept_record_ids")
    if kc_type in {"procedure", "representation"}:
        if not evidence_plan.modeling_record_ids:
            raise ValueError(f"{kc_type} lesson objectives require modeling_record_ids")
        if not evidence_plan.practice_record_ids:
            raise ValueError(f"{kc_type} lesson objectives require practice_record_ids")


def _assert_modeling_ids_from_support(
    *,
    kc_type: str,
    evidence_plan: StepEvidencePlan,
    worked_example_support_ids: list[str],
    exercise_item_support_ids: list[str],
) -> None:
    if worked_example_support_ids:
        invalid_modeling_ids = [
            record_id
            for record_id in evidence_plan.modeling_record_ids
            if record_id not in worked_example_support_ids
        ]
        if invalid_modeling_ids:
            raise ValueError(
                f"{kc_type} modeling_record_ids must come from worked_example support: "
                f"{invalid_modeling_ids}"
            )
        return
    if exercise_item_support_ids:
        invalid_modeling_ids = [
            record_id
            for record_id in evidence_plan.modeling_record_ids
            if record_id not in exercise_item_support_ids
        ]
        if invalid_modeling_ids:
            raise ValueError(
                f"{kc_type} modeling_record_ids must come from exercise_item support "
                f"when no worked_example exists: {invalid_modeling_ids}"
            )
        return
    raise ValueError(f"{kc_type} lesson objectives require modeling support in KC records")


def _assert_evidence_policy_for_kc_type(
    *,
    evidence_plan: StepEvidencePlan,
    kc_type: str,
    worked_example_support_ids: list[str],
    exercise_item_support_ids: list[str],
) -> None:
    _assert_has_required_groups(evidence_plan, kc_type=kc_type)

    if kc_type == "concept":
        if evidence_plan.modeling_record_ids:
            raise ValueError("concept lesson objectives must not define modeling_record_ids")
        return

    if kc_type in {"procedure", "representation"}:
        _assert_modeling_ids_from_support(
            kc_type=kc_type,
            evidence_plan=evidence_plan,
            worked_example_support_ids=worked_example_support_ids,
            exercise_item_support_ids=exercise_item_support_ids,
        )


def summarize_evidence_bundle(
    *,
    lesson_objective_id: str,
    evidence_bundle: list[JsonObject],
) -> JsonObject:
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
