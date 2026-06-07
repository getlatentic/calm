"""Authoritative lesson planning from expert-curated AO->textbook linkage.

This module builds the lesson-planning artefacts (knowledge components, evidence
plans, assessments) DIRECTLY from the curated `ao_textbook_*` rows, instead of
letting the LLM re-derive them. The expert curation already decided, per atomic
objective, which textbook record plays which role (foundation / instruction /
worked_example / exercise) and which assessment to reuse — so honoring that
structurally prevents the failures the LLM path produces, namely:

  * `reused_modeling_record` — each objective gets ITS OWN curated worked example,
    so a single modeling record is never shared across distinct objectives.
  * `ungrounded_evaluation_material` — assessments come from curated exercises,
    not invented ("worksheet", "answer key") content.

It is deliberately a SEPARATE module from the LLM precompute pipeline so the two
grounding strategies stay independent and independently testable. The pipeline
branches here when `grounding_mode == "manual_linkage"`.

Input shape (one dict per atomic objective, as loaded from the DB linkage):

    {
      "ao_id": str,
      "ao_order": int,
      "curriculum_objective_id": str,
      "objective_text": str,
      "bloom_level": str,
      "assessment": {"question": str, "expected_answer": str, ...} | None,
      "record_links": [{"record_id": str, "role": str, "link_order": int}, ...],
      "practice_record_ids": [str, ...],
    }
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import cast

from app.shared.json_types import JsonObject

from ...schemas.session_plan import (
    AssessmentItem,
    AtomicObjective,
    CandidateKC,
    CandidateKCPlan,
    StepEvidencePlan,
)
from ...validation.session_plan_rules import MAX_LESSON_OBJECTIVES


def _dict_list(value: object) -> list[JsonObject]:
    """List narrowing; ``[]`` if not a list.

    Local replacement for the retired ``json_coerce.as_object_list``.
    """
    return cast(list[JsonObject], value) if isinstance(value, list) else []


def _stripped_str_list(value: object) -> list[str]:
    """Strip+filter on a list of strings; ``[]`` if not a list.

    Local replacement for the retired ``json_coerce.as_str_list``.
    """
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()]


# Role -> evidence bucket. Foundation + instruction are explanatory (concept);
# worked_example is modeling; exercise/practice are practice.
_CONCEPT_ROLES = frozenset({"foundation", "instruction"})
_MODELING_ROLES = frozenset({"worked_example"})
_PRACTICE_ROLES = frozenset({"exercise"})

_VALID_BLOOM = frozenset({"remember", "understand", "apply", "analyze"})


@dataclass(frozen=True)
class CuratedObjective:
    """Normalised curated atomic objective ready for artefact construction."""

    ao_id: str
    ao_order: int
    curriculum_objective_id: str
    objective_text: str
    bloom_level: str
    concept_record_ids: list[str]
    modeling_record_ids: list[str]
    practice_record_ids: list[str]
    assessment: JsonObject | None

    @property
    def supporting_record_ids(self) -> list[str]:
        """All curated records for this objective, de-duplicated, order-stable."""
        ordered: list[str] = []
        seen: set[str] = set()
        for record_id in (
            *self.concept_record_ids,
            *self.modeling_record_ids,
            *self.practice_record_ids,
        ):
            if record_id and record_id not in seen:
                seen.add(record_id)
                ordered.append(record_id)
        return ordered

    @property
    def kc_type(self) -> str:
        """Derive kc_type from the curated evidence shape.

        A procedure needs a worked example; if there is no modeling record the
        objective is taught as a concept (explanation only). This mirrors
        `required_block_types_for_kc` in the session_plan schema.
        """
        if self.modeling_record_ids:
            return "procedure"
        return "concept"

    @property
    def lesson_objective_id(self) -> str:
        return self.ao_id

    @property
    def kc_id(self) -> str:
        return f"{self.ao_id}-kc01"

    @property
    def normalized_bloom(self) -> str:
        value = (self.bloom_level or "").strip().lower()
        return value if value in _VALID_BLOOM else "apply"


def normalize_curated_objective(payload: JsonObject) -> CuratedObjective:
    """Turn one raw curated AO dict into a normalised CuratedObjective."""
    links = _dict_list(payload.get("record_links"))
    by_role: dict[str, list[tuple[int, str]]] = {}
    for link in links:
        if not isinstance(link, dict):
            continue
        record_id = str(link.get("record_id") or "").strip()
        role = str(link.get("role") or "").strip()
        if not record_id or not role:
            continue
        order = link.get("link_order")
        order = int(order) if isinstance(order, (int, float)) else 0
        by_role.setdefault(role, []).append((order, record_id))

    def ordered_for(roles: frozenset[str]) -> list[str]:
        collected: list[tuple[int, str]] = []
        for role, entries in by_role.items():
            if role in roles:
                collected.extend(entries)
        collected.sort(key=lambda item: item[0])
        result: list[str] = []
        seen: set[str] = set()
        for _, record_id in collected:
            if record_id not in seen:
                seen.add(record_id)
                result.append(record_id)
        return result

    # Practice prefers the explicitly-curated practice_record_ids; fall back to
    # exercise-role links so a procedure always has practice evidence available.
    curated_practice = _stripped_str_list(payload.get("practice_record_ids"))
    practice = curated_practice or ordered_for(_PRACTICE_ROLES)

    assessment = payload.get("assessment")
    assessment_obj = assessment if isinstance(assessment, dict) else None

    ao_order_raw = payload.get("ao_order")
    ao_order = (
        int(ao_order_raw) if isinstance(ao_order_raw, (int, float, str)) and ao_order_raw else 0
    )

    return CuratedObjective(
        ao_id=str(payload.get("ao_id") or "").strip(),
        ao_order=ao_order,
        curriculum_objective_id=str(payload.get("curriculum_objective_id") or "").strip(),
        objective_text=str(payload.get("objective_text") or "").strip(),
        bloom_level=str(payload.get("bloom_level") or "").strip(),
        concept_record_ids=ordered_for(_CONCEPT_ROLES),
        modeling_record_ids=ordered_for(_MODELING_ROLES),
        practice_record_ids=practice,
        assessment=assessment_obj,
    )


def _merge_curated_objectives(objectives: list[CuratedObjective]) -> CuratedObjective:
    """Fold several curated objectives (sharing a curriculum objective) into one.

    Evidence record ids are unioned (order-stable, de-duplicated) so the merged
    objective keeps every curated record; the lowest-order objective's identity is
    kept as the stable id, the distinct objective texts are joined, and the first
    available curated assessment is reused. kc_type then follows the merged
    evidence shape (procedure if any member carried a worked example).
    """
    if len(objectives) == 1:
        return objectives[0]
    ordered = sorted(objectives, key=lambda objective: objective.ao_order)
    primary = ordered[0]

    def _union(select: Callable[[CuratedObjective], list[str]]) -> list[str]:
        merged: list[str] = []
        seen: set[str] = set()
        for objective in ordered:
            for record_id in select(objective):
                if record_id and record_id not in seen:
                    seen.add(record_id)
                    merged.append(record_id)
        return merged

    texts: list[str] = []
    for objective in ordered:
        text = objective.objective_text.strip()
        if text and text not in texts:
            texts.append(text)

    assessment = next((objective.assessment for objective in ordered if objective.assessment), None)
    return CuratedObjective(
        ao_id=primary.ao_id,
        ao_order=primary.ao_order,
        curriculum_objective_id=primary.curriculum_objective_id,
        objective_text="; ".join(texts),
        bloom_level=primary.bloom_level,
        concept_record_ids=_union(lambda objective: objective.concept_record_ids),
        modeling_record_ids=_union(lambda objective: objective.modeling_record_ids),
        practice_record_ids=_union(lambda objective: objective.practice_record_ids),
        assessment=assessment,
    )


def compress_curated_objectives(
    objectives: list[CuratedObjective],
    *,
    max_objectives: int = MAX_LESSON_OBJECTIVES,
) -> list[CuratedObjective]:
    """Deterministically fold curated objectives down to the lesson cap.

    A single lesson may define at most ``max_objectives`` core objectives, but an
    expert linkage can curate more atomic objectives than that (e.g. several
    "apply X in everyday life" sub-objectives under one performance objective).
    Rather than letting the strict validator hard-fail the request with a 422,
    consolidate the finest decomposition back toward the authoritative
    curriculum-objective level: repeatedly collapse the largest
    same-curriculum-objective group into one until the count fits. The curation's
    intent and evidence are preserved. This is the curated-path counterpart to
    ``compress_knowledge_components`` on the LLM planning path.
    """
    if len(objectives) <= max_objectives:
        return objectives

    groups: dict[str, list[CuratedObjective]] = {}
    group_order: list[str] = []
    for objective in objectives:
        key = objective.curriculum_objective_id or objective.ao_id
        if key not in groups:
            groups[key] = []
            group_order.append(key)
        groups[key].append(objective)

    def _total() -> int:
        return sum(len(groups[key]) for key in group_order)

    # Collapse the largest multi-member group fully, largest-first, until in cap.
    while _total() > max_objectives:
        candidate = max(
            (key for key in group_order if len(groups[key]) > 1),
            key=lambda key: len(groups[key]),
            default=None,
        )
        if candidate is None:
            break  # every group is a single objective; handled by the fallback
        groups[candidate] = [_merge_curated_objectives(groups[candidate])]

    merged = [objective for key in group_order for objective in groups[key]]

    # Fallback: more distinct curriculum objectives than the cap allows. Merge
    # adjacent objectives by order — a last resort that crosses curriculum-objective
    # boundaries so the request can still produce a (capped) plan.
    if len(merged) > max_objectives:
        merged.sort(key=lambda objective: objective.ao_order)
        while len(merged) > max_objectives:
            merged[0:2] = [_merge_curated_objectives(merged[0:2])]

    merged.sort(key=lambda objective: objective.ao_order)
    return merged


@dataclass(frozen=True)
class CuratedPlanningArtifacts:
    """Authoritative artefacts built directly from curated linkage."""

    atomic_objectives: list[AtomicObjective]
    kc_plans: dict[str, CandidateKCPlan]
    combined_kc_plan: CandidateKCPlan
    resolved_kcs: list[CandidateKC]
    step_evidence_plans: dict[str, StepEvidencePlan]
    assessment_items: dict[str, AssessmentItem]


def _build_candidate_kc(objective: CuratedObjective) -> CandidateKC:
    return CandidateKC.model_validate(
        {
            "kc_id": objective.kc_id,
            "kc_type": objective.kc_type,
            "objective_text": objective.objective_text,
            "curriculum_objective_id": objective.curriculum_objective_id,
            "kc_focus": objective.objective_text,
            "supporting_record_ids": objective.supporting_record_ids,
            "bloom_level": objective.normalized_bloom,
        }
    )


def _build_evidence_plan(objective: CuratedObjective) -> StepEvidencePlan:
    return StepEvidencePlan.model_validate(
        {
            "lesson_objective_id": objective.lesson_objective_id,
            "selected_record_ids": objective.supporting_record_ids,
            "concept_record_ids": objective.concept_record_ids,
            "modeling_record_ids": objective.modeling_record_ids,
            "practice_record_ids": objective.practice_record_ids,
            "visual_record_ids": [],
        }
    )


def _build_assessment_item(objective: CuratedObjective) -> AssessmentItem | None:
    if not objective.assessment:
        return None
    question = str(objective.assessment.get("question") or "").strip()
    expected = str(objective.assessment.get("expected_answer") or "").strip()
    if not question or not expected:
        return None
    return AssessmentItem.model_validate(
        {
            "kc_id": objective.kc_id,
            "lesson_objective_id": objective.lesson_objective_id,
            "question": question,
            "expected_answer": expected,
            "bloom_justification": (
                f"Reused curated exercise assessing this objective at the "
                f"{objective.normalized_bloom} level."
            ),
        }
    )


def build_curated_planning(
    *,
    curated_objectives: list[JsonObject],
    theme: str | None = None,
    entry_behaviour: list[str] | None = None,
    instructional_materials: list[str] | None = None,
) -> CuratedPlanningArtifacts:
    """Build authoritative planning artefacts from curated AO linkage rows.

    Only objectives that actually carry textbook evidence become KCs; an AO with
    no curated records cannot be grounded here and is skipped (the caller may
    cold-start it separately).
    """
    normalized = [normalize_curated_objective(payload) for payload in curated_objectives]
    grounded = [
        objective for objective in normalized if objective.ao_id and objective.supporting_record_ids
    ]
    grounded.sort(key=lambda objective: objective.ao_order)

    if not grounded:
        raise ValueError("no curated objective has supporting textbook records")

    # A single lesson may define at most MAX_LESSON_OBJECTIVES core objectives.
    # When the curation decomposes a subtopic more finely than that, consolidate
    # toward the curriculum-objective level so the request succeeds deterministically
    # instead of hard-failing at the strict validator.
    grounded = compress_curated_objectives(grounded)

    atomic_objectives: list[AtomicObjective] = []
    kc_plans: dict[str, CandidateKCPlan] = {}
    resolved_kcs: list[CandidateKC] = []
    step_evidence_plans: dict[str, StepEvidencePlan] = {}
    assessment_items: dict[str, AssessmentItem] = {}

    for order, objective in enumerate(grounded, start=1):
        words = objective.objective_text.split()
        bloom_verb = words[0].lower() if words else "apply"
        atomic_objectives.append(
            AtomicObjective.model_validate(
                {
                    "atomic_objective_id": objective.ao_id,
                    "curriculum_objective_id": objective.curriculum_objective_id,
                    "objective_text": objective.objective_text,
                    "bloom_verb": bloom_verb,
                    "bloom_level": objective.normalized_bloom,
                    "objective_order": order,
                }
            )
        )

        candidate_kc = _build_candidate_kc(objective)
        resolved_kcs.append(candidate_kc)
        kc_plans[objective.ao_id] = CandidateKCPlan.model_validate(
            {
                "candidate_kcs": [candidate_kc.model_dump()],
                "theme": theme,
                "entry_behaviour": entry_behaviour or [],
                "instructional_materials": instructional_materials or [],
            }
        )

        step_evidence_plans[objective.lesson_objective_id] = _build_evidence_plan(objective)

        assessment_item = _build_assessment_item(objective)
        if assessment_item is not None:
            assessment_items[objective.lesson_objective_id] = assessment_item

    combined_kc_plan = CandidateKCPlan.model_validate(
        {
            "candidate_kcs": [kc.model_dump() for kc in resolved_kcs],
            "theme": theme,
            "entry_behaviour": entry_behaviour or [],
            "instructional_materials": instructional_materials or [],
        }
    )

    return CuratedPlanningArtifacts(
        atomic_objectives=atomic_objectives,
        kc_plans=kc_plans,
        combined_kc_plan=combined_kc_plan,
        resolved_kcs=resolved_kcs,
        step_evidence_plans=step_evidence_plans,
        assessment_items=assessment_items,
    )
