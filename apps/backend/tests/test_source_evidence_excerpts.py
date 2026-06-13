"""Source evidence must carry real textbook passages, not citation labels.

Plan references are citation strings ending in a record id; resolved excerpts
replace them as the evidence the model grounds in. Unresolved references keep
the citation string (legacy behaviour) so nothing breaks when a record is
missing.
"""

from __future__ import annotations

from app.domains.experiments.domain.types import ConditionCode
from app.domains.experiments.study_pack.profiles import profile_for
from app.domains.experiments.study_pack.request_builder import StudyPackConditionRequestBuilder
from app.domains.expert_content.application.excerpt_resolver import reference_record_id
from app.shared.experiment_enums import Hypothesis
from app.shared.session_plan_view import SessionPlanView

_CITATION = "Chapter 2: Highest common factor and lowest common multiple (ch02-b029)"


def test_reference_record_id_parses_trailing_id() -> None:
    assert reference_record_id(_CITATION) == "ch02-b029"
    assert reference_record_id("A reference without an id") is None
    assert reference_record_id("") is None


def _plan(references: list[str]) -> SessionPlanView:
    # C2 builds step-level units, so the plan needs one core step.
    return SessionPlanView.model_validate(
        {
            "subject": "Mathematics",
            "grade": "JSS1",
            "topic": "LCM",
            "references": references,
            "steps": [
                {
                    "step_id": "s1",
                    "step_kind": "core",
                    "title": "Find the LCM",
                    "content": "List multiples of each number.",
                    "lesson_objective_id": "lop01",
                }
            ],
        }
    )


def test_resolved_excerpt_replaces_citation_and_keeps_it_as_title() -> None:
    builder = StudyPackConditionRequestBuilder()
    request = builder.build_h1_request(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=_plan([_CITATION]),
        profile=profile_for(Hypothesis.H1, ConditionCode.C2),
        source_excerpts={"ch02-b029": "A multiple is a number that can be divided…"},
    )
    item = request.units[0].source_evidence[0]
    assert item.excerpt == "A multiple is a number that can be divided…"
    assert item.title == _CITATION
    assert item.source_ref == "REF-1"


def test_unresolved_reference_falls_back_to_citation_string() -> None:
    builder = StudyPackConditionRequestBuilder()
    request = builder.build_h1_request(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=_plan([_CITATION]),
        profile=profile_for(Hypothesis.H1, ConditionCode.C2),
    )
    item = request.units[0].source_evidence[0]
    assert item.excerpt == _CITATION
    assert item.title is None
