from app.domains.artefacts.types.post_class_review_pack.application.builder import (
    PostClassReviewPackBuilder,
)
from app.domains.learner_state.domain.models import (
    LearnerCurriculumProfile,
    LearnerPreferences,
    LearnerState,
)
from app.shared.session_plan_view import SessionPlanView


def test_learner_level_review_pack_plan_applies_learning_policy() -> None:
    session_plan = SessionPlanView.model_validate(
        {
            "subject": "Mathematics",
            "grade": "SS1",
            "term": "First Term",
            "week": 1,
            "topic": "Number Bases",
            "subtopic": "Binary Conversion",
            "lesson_plan_objectives": [
                {
                    "lesson_objective_id": "obj-1",
                    "curriculum_objective_id": "curr-1",
                    "objective_text": "Convert binary numbers to base 10",
                }
            ],
            "steps": [
                {
                    "step_id": "step-core",
                    "step_kind": "core",
                    "instructional_type": "explain_example_practice",
                    "lesson_objective_id": "obj-1",
                    "estimated_minutes": 15,
                },
                {
                    "step_id": "step-check",
                    "step_kind": "evaluation",
                    "instructional_type": "check",
                    "estimated_minutes": 5,
                },
            ],
        }
    )

    builder = PostClassReviewPackBuilder()
    class_level_plan = builder.build_class_level_plan(
        artefact_plan_id="AP-CLASS-1",
        plan_version_id="LPV-1",
        session_plan=session_plan,
    )
    learner_plan = builder.build_learner_level_plan(
        artefact_plan_id="AP-LRN-1",
        class_level_plan=class_level_plan,
        learner_state=LearnerState(
            student_id="ST-1",
            curriculum_profile=LearnerCurriculumProfile(),
            preferences=LearnerPreferences(
                pace_preference="fast",
                time_budget_minutes=10,
            ),
            mastered_step_ids=["step-core"],
        ),
    )

    assert learner_plan.lesson_objective_ids == ["obj-1"]
    assert [step.step_id for step in learner_plan.steps] == ["step-core", "step-check"]
    assert learner_plan.steps[0].status == "skip"
    assert learner_plan.steps[0].type == "example"
    assert learner_plan.steps[1].status == "review"
    assert sum(step.estimated_minutes or 0 for step in learner_plan.steps) == 10
