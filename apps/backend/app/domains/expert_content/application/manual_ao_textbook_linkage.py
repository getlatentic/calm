"""Manual AO-to-textbook linkage helpers.

This module supports a manual, one-subtopic-at-a-time workflow:

1. Extract the atomic-objective source row for one subtopic.
2. Extract the reduced textbook records for the same subtopic.
3. Render the corrected prompt template with those inputs.
4. Validate the returned cache row against the source records.
"""

from __future__ import annotations

import json
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Literal, cast

from pydantic import BaseModel, ConfigDict, Field, model_validator

JsonObject = dict[str, Any]

BloomLevel = Literal["remember", "understand", "apply", "analyze"]
LinkageStatus = Literal["mapped", "needs_review", "no_records"]
LinkageRole = Literal["foundation", "instruction", "worked_example", "exercise"]
LinkageMethod = Literal["rule_type", "rule_heading", "judgment"]
BlockType = Literal["explanation", "worked_example", "practice"]
InstructionalType = Literal[
    "explain_only",
    "explain_practice",
    "explain_example_practice",
]
ReviewCategory = Literal[
    "ambiguous_record_scope",
    "ao_no_evidence",
    "candidate_new_atomic_objective",
    "no_reused_assessment",
    "corpus_gap",
    "curriculum_textbook_mismatch",
    "prerequisite_only_evidence",
]
AOEvidenceClassification = Literal["direct", "prerequisite_only", "none"]
CandidateAtomicObjectiveKind = Literal[
    "prerequisite",
    "missing_direct_objective",
    "extension_or_enrichment",
    "curriculum_textbook_mismatch",
]
CandidateAtomicObjectiveStatus = Literal["candidate_for_expert_review"]
CandidateAtomicObjectiveReviewVerdict = Literal[
    "has_candidates",
    "no_candidate_records",
    "no_source_records",
]

ATOMIC_OBJECTIVE_PLACEHOLDER = "{{ATOMIC_OBJECTIVES}}"
TEXTBOOK_RECORDS_PLACEHOLDER = "{{TEXTBOOK_RECORDS}}"

BLOOM_VERB_MAP: dict[str, BloomLevel] = {
    "list": "remember",
    "name": "remember",
    "state": "remember",
    "define": "remember",
    "identify": "remember",
    "recall": "remember",
    "recognise": "remember",
    "recognize": "remember",
    "count": "remember",
    "write": "remember",
    "read": "remember",
    "explain": "understand",
    "describe": "understand",
    "discuss": "understand",
    "distinguish": "understand",
    "classify": "understand",
    "compare": "understand",
    "interpret": "understand",
    "convert": "apply",
    "solve": "apply",
    "calculate": "apply",
    "apply": "apply",
    "use": "apply",
    "draw": "apply",
    "construct": "apply",
    "find": "apply",
    "determine": "apply",
    "compute": "apply",
    "add": "apply",
    "subtract": "apply",
    "multiply": "apply",
    "divide": "apply",
    "round": "apply",
    "estimate": "apply",
    "approximate": "apply",
    "express": "apply",
    "present": "apply",
    "bisect": "apply",
    "measure": "apply",
    "analyze": "analyze",
    "analyse": "analyze",
    "differentiate": "analyze",
    "examine": "analyze",
    "verify": "analyze",
}


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RecordLink(StrictModel):
    record_id: str = Field(..., min_length=1)
    role: LinkageRole
    method: LinkageMethod
    rationale: str | None = None

    @model_validator(mode="after")
    def _validate_rationale(self) -> RecordLink:
        if self.method == "judgment" and not (self.rationale or "").strip():
            raise ValueError("judgment links require a rationale")
        if self.method != "judgment" and self.rationale is not None:
            raise ValueError("rule-based links must use rationale=null")
        return self


class StepBlueprint(StrictModel):
    block_types: list[BlockType] = Field(..., min_length=1)
    instructional_type: InstructionalType

    @model_validator(mode="after")
    def _validate_consistency(self) -> StepBlueprint:
        expected_block_types = list(dict.fromkeys(self.block_types))
        if expected_block_types != self.block_types:
            raise ValueError("block_types must not contain duplicates")
        if not self.block_types or self.block_types[0] != "explanation":
            raise ValueError("block_types must start with explanation")

        has_worked_example = "worked_example" in self.block_types
        has_practice = "practice" in self.block_types
        expected_instructional_type: InstructionalType
        if has_worked_example:
            expected_instructional_type = "explain_example_practice"
        elif has_practice:
            expected_instructional_type = "explain_practice"
        else:
            expected_instructional_type = "explain_only"
        if self.instructional_type != expected_instructional_type:
            raise ValueError("instructional_type must match the derived value from block_types")
        return self


class Assessment(StrictModel):
    question: str = Field(..., min_length=1)
    expected_answer: str = Field(..., min_length=1)
    bloom_level: BloomLevel
    source_exercise_id: str | None = None
    hints: list[str] = Field(default_factory=list)
    method: Literal["reused", "llm_grounded"]

    @model_validator(mode="after")
    def _validate_method(self) -> Assessment:
        if self.method == "reused" and not (self.source_exercise_id or "").strip():
            raise ValueError("reused assessments require source_exercise_id")
        if self.method == "llm_grounded" and self.source_exercise_id is not None:
            raise ValueError("llm_grounded assessments must set source_exercise_id=null")
        return self


class ExcludedRecord(StrictModel):
    record_id: str = Field(..., min_length=1)
    record_type: str = Field(..., min_length=1)
    reason: str = Field(..., min_length=1)


class ReviewItem(StrictModel):
    record_id: str = Field(..., min_length=1)
    candidate_ao_ids: list[str] = Field(default_factory=list)
    candidate_roles: list[str] = Field(default_factory=list)
    issue: str = Field(..., min_length=1)
    rationale: str = Field(..., min_length=1)


class CategoryReason(StrictModel):
    category: ReviewCategory
    reason: str = Field(..., min_length=1)


class CandidateAtomicObjective(StrictModel):
    candidate_ao_id: str = Field(..., min_length=1)
    candidate_kind: CandidateAtomicObjectiveKind
    proposed_objective_text: str = Field(..., min_length=1)
    bloom_verb: str = Field(..., min_length=1)
    bloom_level: BloomLevel
    source_record_ids: list[str] = Field(..., min_length=1)
    evidence_quote: str = Field(..., min_length=1)
    closest_existing_ao_ids: list[str] = Field(default_factory=list)
    rationale: str = Field(..., min_length=1)
    status: CandidateAtomicObjectiveStatus


class CandidateAtomicObjectiveReview(StrictModel):
    reviewed: bool
    verdict: CandidateAtomicObjectiveReviewVerdict
    rationale: str = Field(..., min_length=1)


class AtomicObjectiveLinkage(StrictModel):
    ao_id: str = Field(..., min_length=1)
    ao_order: int = Field(..., ge=1)
    curriculum_objective_id: str = Field(..., min_length=1)
    curriculum_objective_text: str = Field(..., min_length=1)
    text: str = Field(..., min_length=1)
    bloom_verb: str = Field(..., min_length=1)
    bloom_level: BloomLevel
    record_links: list[RecordLink] = Field(default_factory=list)
    practice_record_ids: list[str] = Field(default_factory=list)
    step_blueprint: StepBlueprint
    assessment: Assessment | None = None
    evidence_classification: AOEvidenceClassification | None = None
    review_categories: list[ReviewCategory] = Field(default_factory=list)


class ManualSubtopicLinkageRow(StrictModel):
    subtopic_id: str = Field(..., min_length=1)
    subtopic_title: str = Field(..., min_length=1)
    status: LinkageStatus
    status_reasons: list[str] = Field(default_factory=list)
    shared_foundation_record_ids: list[str] = Field(default_factory=list)
    excluded_records: list[ExcludedRecord] = Field(default_factory=list)
    review_items: list[ReviewItem] = Field(default_factory=list)
    candidate_atomic_objectives: list[CandidateAtomicObjective] = Field(default_factory=list)
    candidate_atomic_objective_review: CandidateAtomicObjectiveReview | None = None
    atomic_objectives: list[AtomicObjectiveLinkage] = Field(default_factory=list)
    review_categories: list[ReviewCategory] = Field(default_factory=list)
    category_reasons: list[CategoryReason] = Field(default_factory=list)


@dataclass(frozen=True)
class ManualLinkageValidationReport:
    valid: bool
    errors: list[str]
    warnings: list[str]
    total_source_records: int
    assigned_record_count: int
    shared_foundation_count: int
    excluded_record_count: int
    review_record_count: int

    def as_json(self) -> JsonObject:
        return asdict(self)


def infer_bloom_verb(objective_text: str) -> str:
    words = objective_text.strip().split()
    if not words:
        return ""
    return words[0].lower().strip(".,:;!?")


def infer_bloom_level(objective_text: str) -> BloomLevel:
    verb = infer_bloom_verb(objective_text)
    return BLOOM_VERB_MAP.get(verb, "apply")


def flatten_atomic_objectives(subtopic_row: JsonObject) -> list[JsonObject]:
    ordered: list[JsonObject] = []
    order = 1
    for curriculum_objective in subtopic_row.get("curriculum_objectives") or []:
        if not isinstance(curriculum_objective, dict):
            continue
        source = cast(JsonObject, curriculum_objective.get("source") or {})
        curriculum_objective_id = str(source.get("curriculum_objective_id") or "").strip()
        curriculum_objective_text = str(source.get("text") or "").strip()
        for atomic_objective in curriculum_objective.get("atomic_decomposition") or []:
            if not isinstance(atomic_objective, dict):
                continue
            text = str(atomic_objective.get("text") or "").strip()
            ordered.append(
                {
                    "ao_id": str(atomic_objective.get("atomic_objective_id") or "").strip(),
                    "ao_order": order,
                    "curriculum_objective_id": curriculum_objective_id,
                    "curriculum_objective_text": curriculum_objective_text,
                    "text": text,
                    "bloom_verb": infer_bloom_verb(text),
                    "bloom_level": infer_bloom_level(text),
                }
            )
            order += 1
    return ordered


def load_subtopic_atomic_objective_source(path: Path, subtopic_id: str) -> JsonObject:
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            payload = json.loads(line)
            if str(payload.get("subtopic_id") or "").strip() == subtopic_id:
                return cast(JsonObject, payload)
    raise ValueError(f"Unknown subtopic_id in atomic-objective source: {subtopic_id}")


def load_reduced_subtopic_textbook_records(path: Path, subtopic_id: str) -> list[JsonObject]:
    reduced: list[JsonObject] = []
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            payload = cast(JsonObject, json.loads(line))
            linked_subtopics = payload.get("subtopic_ids") or []
            if subtopic_id not in linked_subtopics:
                continue
            reduced.append(
                {
                    "record_id": str(payload.get("record_id") or "").strip(),
                    "record_type": str(payload.get("record_type") or "").strip(),
                    "heading_path": payload.get("heading_path"),
                    "content_text": str(payload.get("content_text") or ""),
                    "prompt_text": str(payload.get("prompt_text") or ""),
                    "answer_text": str(payload.get("answer_text") or ""),
                    "primary_subtopic_id": str(payload.get("primary_subtopic_id") or "").strip()
                    or None,
                }
            )
    return reduced


def build_manual_ao_textbook_linkage_prompt(
    *,
    template_text: str,
    atomic_objective_source: JsonObject,
    textbook_records: list[JsonObject],
) -> str:
    atomic_json = json.dumps(atomic_objective_source, ensure_ascii=False, indent=2)
    records_json = json.dumps(textbook_records, ensure_ascii=False, indent=2)
    return template_text.replace(ATOMIC_OBJECTIVE_PLACEHOLDER, atomic_json).replace(
        TEXTBOOK_RECORDS_PLACEHOLDER,
        records_json,
    )


def _unique_duplicates(items: list[str]) -> list[str]:
    return sorted(item for item, count in Counter(items).items() if count > 1)


def _record_id_list(items: list[JsonObject], key: str) -> list[str]:
    ids: list[str] = []
    for item in items:
        value = str(item.get(key) or "").strip()
        if value:
            ids.append(value)
    return ids


def _assessment_pool_ids(
    *,
    exercise_ids: list[str],
    practice_ids: list[str],
) -> list[str]:
    practice_set = set(practice_ids)
    return [record_id for record_id in exercise_ids if record_id not in practice_set]


def _expected_practice_ids(exercise_ids: list[str]) -> list[str]:
    if len(exercise_ids) >= 3:
        return exercise_ids[:2]
    if len(exercise_ids) == 2:
        return exercise_ids[:1]
    return []


def _expected_block_types(
    *,
    has_worked_example: bool,
    has_practice: bool,
) -> list[BlockType]:
    block_types: list[BlockType] = ["explanation"]
    if has_worked_example:
        block_types.append("worked_example")
    if has_practice:
        block_types.append("practice")
    return block_types


def _check_identity(
    row: ManualSubtopicLinkageRow, atomic_objective_source: JsonObject, source_ao_ids: list[str]
) -> list[str]:
    errors: list[str] = []
    if row.subtopic_id != str(atomic_objective_source.get("subtopic_id") or "").strip():
        errors.append("subtopic_id does not match the atomic-objective source row")
    if row.subtopic_title != str(atomic_objective_source.get("subtopic_title") or "").strip():
        errors.append("subtopic_title does not match the atomic-objective source row")
    if [item.ao_id for item in row.atomic_objectives] != source_ao_ids:
        errors.append("atomic_objectives order does not match the source AO order")
    return errors


def _check_duplicate_record_ids(
    shared_ids: list[str],
    linked_ids: list[str],
    excluded_ids: list[str],
    review_ids: list[str],
    candidate_ids: list[str],
) -> list[str]:
    errors: list[str] = []
    duplicate_shared = _unique_duplicates(shared_ids)
    duplicate_linked = _unique_duplicates(linked_ids)
    duplicate_excluded = _unique_duplicates(excluded_ids)
    duplicate_review = _unique_duplicates(review_ids)
    duplicate_candidates = _unique_duplicates(candidate_ids)
    if duplicate_shared:
        errors.append(f"shared_foundation_record_ids contains duplicates: {duplicate_shared}")
    if duplicate_linked:
        errors.append(f"record_links contains duplicate record ids: {duplicate_linked}")
    if duplicate_excluded:
        errors.append(f"excluded_records contains duplicates: {duplicate_excluded}")
    if duplicate_review:
        errors.append(f"review_items contains duplicates: {duplicate_review}")
    if duplicate_candidates:
        errors.append(f"candidate_atomic_objectives contains duplicate ids: {duplicate_candidates}")
    return errors


def _check_membership_and_overlap(
    shared_set: set[str],
    linked_set: set[str],
    excluded_set: set[str],
    review_set: set[str],
    source_record_id_set: set[str],
) -> list[str]:
    errors: list[str] = []
    for category_name, record_ids in {
        "shared_foundation_record_ids": shared_set,
        "record_links": linked_set,
        "excluded_records": excluded_set,
        "review_items": review_set,
    }.items():
        unknown = sorted(record_ids - source_record_id_set)
        if unknown:
            errors.append(f"{category_name} contains unknown record ids: {unknown}")

    for left_name, left_set in {
        "shared_foundation_record_ids": shared_set,
        "record_links": linked_set,
        "excluded_records": excluded_set,
        "review_items": review_set,
    }.items():
        for right_name, right_set in {
            "shared_foundation_record_ids": shared_set,
            "record_links": linked_set,
            "excluded_records": excluded_set,
            "review_items": review_set,
        }.items():
            if left_name >= right_name:
                continue
            overlap = sorted(left_set & right_set)
            if overlap:
                errors.append(f"{left_name} and {right_name} overlap: {overlap}")

    accounted_ids = shared_set | linked_set | excluded_set | review_set
    missing_record_ids = sorted(source_record_id_set - accounted_ids)
    extra_record_ids = sorted(accounted_ids - source_record_id_set)
    if missing_record_ids:
        errors.append(f"source records not accounted for: {missing_record_ids}")
    if extra_record_ids:
        errors.append(f"accounted record ids missing from source input: {extra_record_ids}")
    return errors


def _check_status(row: ManualSubtopicLinkageRow, source_record_ids: list[str]) -> list[str]:
    errors: list[str] = []
    if row.review_items and row.status == "mapped":
        errors.append("status='mapped' is invalid when review_items are present")
    if not source_record_ids and row.status != "no_records":
        errors.append("status must be 'no_records' when the source record set is empty")
    if source_record_ids and row.status == "no_records":
        errors.append("status='no_records' is invalid when source records exist")
    return errors


def _check_review_metadata(row: ManualSubtopicLinkageRow, row_category_set: set[str]) -> list[str]:
    errors: list[str] = []
    if row.candidate_atomic_objectives:
        if "candidate_new_atomic_objective" not in row_category_set:
            errors.append(
                "candidate_atomic_objectives require "
                "review_categories to include candidate_new_atomic_objective"
            )
        if row.candidate_atomic_objective_review is None:
            errors.append("candidate_atomic_objectives require candidate review metadata")
        elif row.candidate_atomic_objective_review.verdict != "has_candidates":
            errors.append(
                "candidate_atomic_objective_review verdict must be "
                "'has_candidates' when candidate proposals exist"
            )
    elif "candidate_new_atomic_objective" in row_category_set:
        errors.append(
            "review category candidate_new_atomic_objective requires at least "
            "one candidate_atomic_objectives entry"
        )
    elif (
        row.candidate_atomic_objective_review is not None
        and row.candidate_atomic_objective_review.verdict == "has_candidates"
    ):
        errors.append(
            "candidate_atomic_objective_review verdict 'has_candidates' requires "
            "candidate proposals"
        )

    if row.status == "needs_review":
        if row.candidate_atomic_objective_review is None:
            errors.append("needs_review rows require candidate review metadata")
        elif not row.candidate_atomic_objective_review.reviewed:
            errors.append("candidate_atomic_objective_review.reviewed must be true")

    category_reason_set = {item.category for item in row.category_reasons}
    missing_category_reasons = sorted(row_category_set - category_reason_set)
    if missing_category_reasons:
        errors.append(
            f"review_categories missing category_reasons entries: {missing_category_reasons}"
        )
    return errors


def _check_candidate_objectives(
    row: ManualSubtopicLinkageRow,
    source_record_id_set: set[str],
    excluded_set: set[str],
    source_record_map: dict[str, JsonObject],
    source_ao_ids: list[str],
) -> list[str]:
    errors: list[str] = []
    for candidate in row.candidate_atomic_objectives:
        candidate_source_ids = list(candidate.source_record_ids)
        duplicate_candidate_source_ids = _unique_duplicates(candidate_source_ids)
        if duplicate_candidate_source_ids:
            errors.append(
                "candidate "
                f"{candidate.candidate_ao_id} source_record_ids contains duplicates: "
                f"{duplicate_candidate_source_ids}"
            )

        unknown_candidate_source_ids = sorted(set(candidate_source_ids) - source_record_id_set)
        if unknown_candidate_source_ids:
            errors.append(
                f"candidate {candidate.candidate_ao_id} contains unknown "
                f"source_record_ids: {unknown_candidate_source_ids}"
            )

        excluded_candidate_source_ids = sorted(set(candidate_source_ids) & excluded_set)
        if excluded_candidate_source_ids:
            errors.append(
                f"candidate {candidate.candidate_ao_id} references excluded "
                f"record ids: {excluded_candidate_source_ids}"
            )

        candidate_evidence_sources = [
            source_record_map[record_id]
            for record_id in candidate_source_ids
            if record_id in source_record_map
        ]
        candidate_evidence_text = "\n".join(
            "\n".join(
                [
                    str(record.get("content_text") or ""),
                    str(record.get("prompt_text") or ""),
                    str(record.get("answer_text") or ""),
                ]
            )
            for record in candidate_evidence_sources
        )
        if candidate_evidence_sources and candidate.evidence_quote not in candidate_evidence_text:
            errors.append(
                f"candidate {candidate.candidate_ao_id} evidence_quote must appear "
                "in one of its source records"
            )

        unknown_closest_ao_ids = sorted(set(candidate.closest_existing_ao_ids) - set(source_ao_ids))
        if unknown_closest_ao_ids:
            errors.append(
                f"candidate {candidate.candidate_ao_id} contains unknown "
                f"closest_existing_ao_ids: {unknown_closest_ao_ids}"
            )

        expected_candidate_bloom_verb = infer_bloom_verb(candidate.proposed_objective_text)
        expected_candidate_bloom_level = infer_bloom_level(candidate.proposed_objective_text)
        if candidate.bloom_verb != expected_candidate_bloom_verb:
            errors.append(
                f"candidate {candidate.candidate_ao_id} bloom_verb should be "
                f"'{expected_candidate_bloom_verb}'"
            )
        if candidate.bloom_level != expected_candidate_bloom_level:
            errors.append(
                f"candidate {candidate.candidate_ao_id} bloom_level should be "
                f"'{expected_candidate_bloom_level}'"
            )
    return errors


def _check_ao_field_match(actual_ao: AtomicObjectiveLinkage, expected_ao: JsonObject) -> list[str]:
    errors: list[str] = []
    if actual_ao.ao_order != int(expected_ao["ao_order"]):
        errors.append(f"AO {actual_ao.ao_id} ao_order does not match the source ordering")
    if actual_ao.curriculum_objective_id != str(expected_ao["curriculum_objective_id"]):
        errors.append(f"AO {actual_ao.ao_id} curriculum_objective_id mismatch")
    if actual_ao.curriculum_objective_text != str(expected_ao["curriculum_objective_text"]):
        errors.append(f"AO {actual_ao.ao_id} curriculum_objective_text mismatch")
    if actual_ao.text != str(expected_ao["text"]):
        errors.append(f"AO {actual_ao.ao_id} text mismatch")

    expected_bloom_verb = str(expected_ao["bloom_verb"])
    expected_bloom_level = cast(BloomLevel, expected_ao["bloom_level"])
    if actual_ao.bloom_verb != expected_bloom_verb:
        errors.append(f"AO {actual_ao.ao_id} bloom_verb should be '{expected_bloom_verb}'")
    if actual_ao.bloom_level != expected_bloom_level:
        errors.append(f"AO {actual_ao.ao_id} bloom_level should be '{expected_bloom_level}'")
    return errors


def _check_ao_practice(
    actual_ao: AtomicObjectiveLinkage, exercise_ids: list[str], source_record_index: dict[str, int]
) -> list[str]:
    errors: list[str] = []
    if len(actual_ao.practice_record_ids) > 2:
        errors.append(f"AO {actual_ao.ao_id} practice_record_ids exceeds max length of 2")
    if any(record_id not in exercise_ids for record_id in actual_ao.practice_record_ids):
        errors.append(
            f"AO {actual_ao.ao_id} practice_record_ids must be a subset of exercise links"
        )
    practice_indices = [
        source_record_index[record_id] for record_id in actual_ao.practice_record_ids
    ]
    if practice_indices != sorted(practice_indices):
        errors.append(f"AO {actual_ao.ao_id} practice_record_ids are not in source order")
    expected_practice_ids = _expected_practice_ids(exercise_ids)
    if actual_ao.practice_record_ids != expected_practice_ids:
        errors.append(f"AO {actual_ao.ao_id} practice_record_ids should be {expected_practice_ids}")
    return errors


def _check_ao_block_types(
    actual_ao: AtomicObjectiveLinkage, exercise_ids: list[str], has_worked_example: bool
) -> list[str]:
    errors: list[str] = []
    assessment_pool_ids = _assessment_pool_ids(
        exercise_ids=exercise_ids,
        practice_ids=actual_ao.practice_record_ids,
    )
    expected_block_types = _expected_block_types(
        has_worked_example=has_worked_example,
        has_practice=bool(actual_ao.practice_record_ids or assessment_pool_ids),
    )
    if actual_ao.step_blueprint.block_types != expected_block_types:
        errors.append(f"AO {actual_ao.ao_id} block_types should be {expected_block_types}")
    return errors


def _check_ao_reused_assessment(
    actual_ao: AtomicObjectiveLinkage, source_record_map: dict[str, JsonObject]
) -> list[str]:
    errors: list[str] = []
    if actual_ao.assessment is not None and actual_ao.assessment.method == "reused":
        source_exercise_id = str(actual_ao.assessment.source_exercise_id or "").strip()
        source_record = source_record_map.get(source_exercise_id)
        if source_record is None:
            errors.append(
                f"AO {actual_ao.ao_id} assessment references unknown exercise {source_exercise_id}"
            )
        else:
            source_record_type = str(source_record.get("record_type") or "").strip()
            if source_record_type != "exercise_item":
                errors.append(
                    f"AO {actual_ao.ao_id} reused assessment must reference an exercise_item"
                )
            source_prompt = str(source_record.get("prompt_text") or "")
            source_answer = str(source_record.get("answer_text") or "")
            if actual_ao.assessment.question != source_prompt:
                errors.append(
                    f"AO {actual_ao.ao_id} reused assessment question must match prompt_text"
                )
            if actual_ao.assessment.expected_answer != source_answer:
                errors.append(
                    f"AO {actual_ao.ao_id} reused assessment expected_answer must match answer_text"
                )
    return errors


def _check_one_atomic_objective(
    actual_ao: AtomicObjectiveLinkage,
    expected_ao: JsonObject,
    row: ManualSubtopicLinkageRow,
    shared_set: set[str],
    source_record_index: dict[str, int],
    source_record_map: dict[str, JsonObject],
) -> list[str]:
    errors: list[str] = []
    errors += _check_ao_field_match(actual_ao, expected_ao)
    role_to_indices: dict[str, list[int]] = {}
    exercise_ids: list[str] = []
    has_worked_example = False
    for link in actual_ao.record_links:
        if link.record_id in shared_set:
            errors.append(
                f"AO {actual_ao.ao_id} references shared foundation record {link.record_id}"
            )
        record_index = source_record_index.get(link.record_id)
        if record_index is None:
            continue
        role_to_indices.setdefault(link.role, []).append(record_index)
        if link.role == "exercise":
            exercise_ids.append(link.record_id)
        if link.role == "worked_example":
            has_worked_example = True

    for role, indices in role_to_indices.items():
        if indices != sorted(indices):
            errors.append(f"AO {actual_ao.ao_id} role '{role}' is not in source textbook order")
    errors += _check_ao_practice(actual_ao, exercise_ids, source_record_index)
    errors += _check_ao_block_types(actual_ao, exercise_ids, has_worked_example)
    errors += _check_ao_reused_assessment(actual_ao, source_record_map)
    if row.status == "mapped":
        if not actual_ao.record_links:
            errors.append(f"AO {actual_ao.ao_id} has no accepted record links")
        if actual_ao.assessment is None:
            errors.append(f"AO {actual_ao.ao_id} is missing an assessment")
    return errors


def _check_atomic_objective_links(
    row: ManualSubtopicLinkageRow,
    source_atomic_objectives: list[JsonObject],
    shared_set: set[str],
    source_record_index: dict[str, int],
    source_record_map: dict[str, JsonObject],
) -> list[str]:
    errors: list[str] = []
    for expected_ao, actual_ao in zip(
        source_atomic_objectives, row.atomic_objectives, strict=False
    ):
        errors += _check_one_atomic_objective(
            actual_ao, expected_ao, row, shared_set, source_record_index, source_record_map
        )
    return errors


def validate_manual_linkage_row(
    *,
    row_payload: JsonObject,
    atomic_objective_source: JsonObject,
    textbook_records: list[JsonObject],
) -> ManualLinkageValidationReport:
    row = ManualSubtopicLinkageRow.model_validate(row_payload)
    source_record_ids = [str(record.get("record_id") or "").strip() for record in textbook_records]
    source_record_ids = [record_id for record_id in source_record_ids if record_id]
    source_record_id_set = set(source_record_ids)
    source_record_index = {record_id: index for index, record_id in enumerate(source_record_ids)}
    source_record_map = {
        str(record.get("record_id") or "").strip(): record for record in textbook_records
    }
    source_atomic_objectives = flatten_atomic_objectives(atomic_objective_source)
    source_ao_ids = [str(item["ao_id"]) for item in source_atomic_objectives]
    shared_ids = list(row.shared_foundation_record_ids)
    linked_ids = [link.record_id for ao in row.atomic_objectives for link in ao.record_links]
    excluded_ids = [item.record_id for item in row.excluded_records]
    review_ids = [item.record_id for item in row.review_items]
    candidate_ids = [item.candidate_ao_id for item in row.candidate_atomic_objectives]
    shared_set = set(shared_ids)
    linked_set = set(linked_ids)
    excluded_set = set(excluded_ids)
    review_set = set(review_ids)
    row_category_set = {str(category) for category in row.review_categories}

    errors: list[str] = []
    errors += _check_identity(row, atomic_objective_source, source_ao_ids)
    errors += _check_duplicate_record_ids(
        shared_ids, linked_ids, excluded_ids, review_ids, candidate_ids
    )
    errors += _check_membership_and_overlap(
        shared_set, linked_set, excluded_set, review_set, source_record_id_set
    )
    errors += _check_status(row, source_record_ids)
    errors += _check_review_metadata(row, row_category_set)
    errors += _check_candidate_objectives(
        row, source_record_id_set, excluded_set, source_record_map, source_ao_ids
    )
    errors += _check_atomic_objective_links(
        row, source_atomic_objectives, shared_set, source_record_index, source_record_map
    )

    warnings: list[str] = []
    if row.status == "mapped" and row.status_reasons:
        warnings.append("status_reasons is non-empty for a mapped row")

    return ManualLinkageValidationReport(
        valid=not errors,
        errors=errors,
        warnings=warnings,
        total_source_records=len(source_record_ids),
        assigned_record_count=len(linked_set | shared_set),
        shared_foundation_count=len(shared_set),
        excluded_record_count=len(excluded_set),
        review_record_count=len(review_set),
    )
