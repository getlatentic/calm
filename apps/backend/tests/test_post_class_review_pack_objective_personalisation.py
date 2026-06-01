"""Objective-preserving section adaptation in the review-pack builder (M3).

When the learner has objective-indexed state, NO section is skipped — every
objective is preserved and the section carries its band + derived policy. This
replaces the old mastered_step_ids skipping for the personalised (P1) path.
"""

from __future__ import annotations

from app.domains.artefacts.types.post_class_review_pack.application.builder import (
    PostClassReviewPackBuilder,
)
from app.domains.learner_state.domain.models import (
    LearnerState,
    ObjectiveLearnerState,
)
from app.shared.session_plan_view import SessionPlanView


def _session_plan() -> SessionPlanView:
    return SessionPlanView.model_validate(
        {
            "subject": "Mathematics",
            "grade": "JSS1",
            "term": "Third Term",
            "week": 1,
            "topic": "Plane Shapes",
            "subtopic": "Area of regular plane shapes",
            "lesson_plan_objectives": [
                {
                    "lesson_objective_id": "lop01",
                    "curriculum_objective_id": "co-1",
                    "objective_text": "Area of a rectangle",
                },
                {
                    "lesson_objective_id": "lop02",
                    "curriculum_objective_id": "co-2",
                    "objective_text": "Area of a triangle",
                },
            ],
            "steps": [
                {
                    "step_id": "s1",
                    "step_kind": "core",
                    "instructional_type": "explain_example_practice",
                    "lesson_objective_id": "lop01",
                    "estimated_minutes": 15,
                },
                {
                    "step_id": "s2",
                    "step_kind": "core",
                    "instructional_type": "explain_example_practice",
                    "lesson_objective_id": "lop02",
                    "estimated_minutes": 15,
                },
                {
                    "step_id": "s3",
                    "step_kind": "evaluation",
                    "instructional_type": "check",
                    "estimated_minutes": 5,
                },
            ],
        }
    )


def test_objective_indexed_adaptation_preserves_every_objective():
    builder = PostClassReviewPackBuilder()
    class_level = builder.build_class_level_plan(
        artefact_plan_id="AP-CLASS", plan_version_id="LPV-1", session_plan=_session_plan()
    )
    learner_plan = builder.build_learner_level_plan(
        artefact_plan_id="AP-LRN",
        class_level_plan=class_level,
        learner_state=LearnerState(
            student_id="ST-1",
            objective_states=[
                ObjectiveLearnerState(
                    lesson_objective_id="lop01", band="remediate", mastery_score=0.2
                ),
                ObjectiveLearnerState(
                    lesson_objective_id="lop02", band="extend", mastery_score=0.9
                ),
            ],
        ),
    )
    core_steps = [s for s in learner_plan.steps if s.step_kind == "core"]
    # objective preservation: no core step skipped, both objectives kept
    assert [s.status for s in core_steps] == ["core", "core"]
    assert {s.lesson_objective_id for s in core_steps} == {"lop01", "lop02"}
    # each section carries its band + derived policy
    by_obj = {s.lesson_objective_id: s for s in core_steps}
    assert by_obj["lop01"].objective_band == "remediate"
    assert by_obj["lop01"].personalisation_policy["explanation_support"] == "high"
    assert by_obj["lop02"].objective_band == "extend"
    assert by_obj["lop02"].personalisation_policy["worked_example_policy"] == "omit"
    # evaluation still becomes a review section
    assert learner_plan.steps[-1].status == "review"


def test_legacy_skipping_still_applies_without_objective_states():
    builder = PostClassReviewPackBuilder()
    class_level = builder.build_class_level_plan(
        artefact_plan_id="AP-CLASS", plan_version_id="LPV-1", session_plan=_session_plan()
    )
    learner_plan = builder.build_learner_level_plan(
        artefact_plan_id="AP-LRN",
        class_level_plan=class_level,
        learner_state=LearnerState(student_id="ST-1", mastered_step_ids=["s1"]),
    )
    by_id = {s.step_id: s for s in learner_plan.steps}
    assert by_id["s1"].status == "skip"
    assert by_id["s2"].status == "core"
    assert by_id["s1"].objective_band is None
