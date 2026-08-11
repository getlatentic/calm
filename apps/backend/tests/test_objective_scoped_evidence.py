"""``evidence_scope="objective"`` must actually scope the evidence per objective.

A condition declaring objective-scoped retrieval showed every unit the same
slice of the lesson's reference list, so the declared scope was a label. These
drive the real builder with the expert linkage the runner resolves, and pin
both the scoping and the fallback for an objective the linkage does not cover.
"""

from __future__ import annotations

from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.experiments.study_pack.evidence_index import build_evidence_index
from app.domains.experiments.study_pack.profiles import profile_for
from app.domains.experiments.study_pack.request_builder import StudyPackConditionRequestBuilder
from app.domains.experiments.study_pack.requests import StudyPackBlock, StudyPackSectionOutput
from app.domains.experiments.study_pack.validator import StudyPackValidator
from app.shared.session_plan_view import SessionPlanView

# Two objectives, four references. The linkage gives each objective a different
# pair, and leaves a third objective uncovered.
PLAN = SessionPlanView.model_validate(
    {
        "subject": "Mathematics",
        "grade": "JSS1",
        "topic": "Plane shapes",
        "lesson_plan_objectives": [
            {
                "lesson_objective_id": "lop01",
                "curriculum_objective_id": "cur-area",
                "objective_text": "Find the area of rectangles.",
            },
            {
                "lesson_objective_id": "lop02",
                "curriculum_objective_id": "cur-perimeter",
                "objective_text": "Find the perimeter of rectangles.",
            },
            {
                "lesson_objective_id": "lop03",
                "curriculum_objective_id": "cur-unlinked",
                "objective_text": "Estimate areas of real objects.",
            },
        ],
        "references": [
            "Area: definition (rec-area-def)",
            "Perimeter: definition (rec-perim-def)",
            "Area: worked example (rec-area-we)",
            "Perimeter: exercises (rec-perim-ex)",
        ],
        "steps": [
            {"step_id": "s1", "step_kind": "core", "lesson_objective_id": "lop01"},
            {"step_id": "s2", "step_kind": "core", "lesson_objective_id": "lop02"},
            {"step_id": "s3", "step_kind": "core", "lesson_objective_id": "lop03"},
        ],
    }
)

# What resolve_objective_record_links returns: {record_id: (role rank, link order)}.
LINKS = {
    "cur-area": {"rec-area-we": (2, 0), "rec-area-def": (1, 0)},
    "cur-perimeter": {"rec-perim-ex": (3, 0), "rec-perim-def": (1, 0)},
}

C2 = profile_for(Hypothesis.H1, ConditionCode.C2)


def _units_by_objective(**kwargs: object) -> dict[str, list[str]]:
    request = StudyPackConditionRequestBuilder().build_h1_request(
        experiment_id="EXP-1", lesson_id="LPV-1", session_plan=PLAN, profile=C2, **kwargs
    )
    return {
        unit.lesson_objective_id: [item.source_ref for item in unit.source_evidence]
        for unit in request.units
    }


def test_each_objective_sees_only_its_linked_references() -> None:
    refs = _units_by_objective(objective_record_links=LINKS)
    # REF-n is fixed to the plan's reference order, so the same source carries
    # the same label wherever it appears.
    assert refs["lop01"] == ["REF-1", "REF-3"]  # area definition, then worked example
    assert refs["lop02"] == ["REF-2", "REF-4"]  # perimeter definition, then exercises
    assert set(refs["lop01"]) & set(refs["lop02"]) == set()


def test_best_grounding_role_comes_first() -> None:
    """Exposition grounds a section better than a practice item."""
    index = build_evidence_index(PLAN, C2, objective_record_links=LINKS)
    perimeter = index.for_objective("lop02")
    assert [item.source_ref for item in perimeter] == ["REF-2", "REF-4"]
    assert perimeter[0].excerpt.startswith("Perimeter: definition")


def test_an_objective_the_linkage_misses_keeps_the_lesson_wide_slice() -> None:
    """Better grounded than blind: no linkage is not a reason to show nothing."""
    refs = _units_by_objective(objective_record_links=LINKS)
    assert refs["lop03"] == ["REF-1", "REF-2", "REF-3"]  # capped at 3 by the policy


def test_scoped_items_carry_the_objective_they_were_scoped_to() -> None:
    index = build_evidence_index(PLAN, C2, objective_record_links=LINKS)
    for item in index.for_objective("lop01"):
        assert item.lesson_objective_id == "lop01"
        assert item.curriculum_objective_id == "cur-area"


def test_without_linkage_every_unit_sees_the_lesson_wide_slice() -> None:
    """The fallback a caller without DB access gets, pinned so it stays visible."""
    refs = _units_by_objective()
    assert refs["lop01"] == refs["lop02"] == refs["lop03"] == ["REF-1", "REF-2", "REF-3"]


def test_units_never_share_evidence_objects() -> None:
    """One unit's items must not be reachable through another."""
    request = StudyPackConditionRequestBuilder().build_h1_request(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=PLAN,
        profile=C2,
        objective_record_links=LINKS,
    )
    seen: set[int] = set()
    for unit in request.units:
        for item in unit.source_evidence:
            assert id(item) not in seen
            seen.add(id(item))


def test_a_section_may_not_cite_another_objectives_evidence() -> None:
    """Scoping what a unit is shown is only half of it.

    With one evidence list per request, judging every section against the union
    accepted a section citing a source it was never shown. Under objective
    scoping that acceptance is a grounding error the validator must catch.
    """
    request = StudyPackConditionRequestBuilder().build_h1_request(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=PLAN,
        profile=profile_for(Hypothesis.H1, ConditionCode.C3),
        objective_record_links=LINKS,
    )
    by_objective = {unit.lesson_objective_id: unit for unit in request.units}
    borrowed = by_objective["lop02"].source_evidence[0].source_ref
    assert borrowed not in [item.source_ref for item in by_objective["lop01"].source_evidence]

    section = StudyPackSectionOutput(
        section_id=by_objective["lop01"].unit_id,
        title="Area",
        lesson_objective_id="lop01",
        blocks=[
            StudyPackBlock(
                block_id="b1",
                block_type="explanation",
                text="...",
                lesson_objective_id="lop01",
                source_refs=[borrowed],
            )
        ],
        source_refs=[borrowed],
    )
    result = StudyPackValidator().validate(
        profile=profile_for(Hypothesis.H1, ConditionCode.C3),
        sections=[section],
        request=request,
    )
    refs_valid = next(check for check in result.checks if check.check == "source_refs_valid")
    assert refs_valid.passed is False
    assert borrowed in refs_valid.details["invalid_refs"]
