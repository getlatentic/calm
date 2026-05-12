import pytest

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.artefacts.types.post_class_review_pack.application.builder import (
    PostClassReviewPackBuilder,
)
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView


@pytest.mark.asyncio
async def test_post_class_review_pack_builder_renders_class_level_pack():
    session_plan = {
        "subject": "Mathematics (General)",
        "track": "General",
        "grade": "SS1",
        "term": "First Term",
        "week": 1,
        "topic": "Revision and number bases",
        "subtopic": "Place value and number systems",
        "curriculum_objectives": [
            {
                "curriculum_objective_id": "cur_obj01",
                "objective_text": "Convert numbers between common bases",
                "objective_order": 1,
            }
        ],
        "lesson_plan_objectives": [
            {
                "lesson_objective_id": "obj01",
                "objective_text": "Convert numbers between common bases",
                "objective_order": 1,
                "curriculum_objective_id": "cur_obj01",
                "curriculum_objective_text": "Convert numbers between common bases",
                "kc_type": "representation",
                "kc_focus": "convert numbers between common bases",
                "source_form": "base 2",
                "target_form": "base 10",
            }
        ],
        "steps": [
            {
                "step_id": "step-intro",
                "step_kind": "intro",
                "instructional_type": None,
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Intro",
                "content": "Set induction.",
                "estimated_minutes": 5,
            },
            {
                "step_id": "step-2",
                "step_kind": "core",
                "instructional_type": "explain_example_practice",
                "kc_type": "representation",
                "lesson_objective_id": "obj01",
                "title": "Practice conversions",
                "content": "Convert 1010 (base 2) to base 10.",
                "estimated_minutes": 15,
            },
            {
                "step_id": "step-evaluation",
                "step_kind": "evaluation",
                "instructional_type": "check",
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Evaluation",
                "content": "Solve a quick check.",
                "estimated_minutes": 5,
            },
        ],
    }

    class FakeItemWriter:
        async def write_items(self, *args: object, **kwargs: object) -> list[JsonObject]:
            return [
                {
                    "id": "block-exp-01",
                    "type": "explanation",
                    "content": "Convert 1010 (base 2) to base 10.",
                }
            ]

    builder = PostClassReviewPackBuilder(block_writer=FakeItemWriter())
    class_level_plan = builder.build_class_level_plan(
        artefact_plan_id="AP-TEST",
        plan_version_id="LPV-TEST",
        session_plan=SessionPlanView.model_validate(session_plan),
    )
    pack = await builder.render_artefact(
        artefact_id="AR-TEST",
        artefact_scope=ArtefactScope.CLASS_LEVEL,
        plan_version_id="LPV-TEST",
        plan=class_level_plan,
        job_id="ABJ-TEST",
    )

    assert pack.artefact_id == "AR-TEST"
    assert pack.plan_version_id == "LPV-TEST"
    assert len(pack.steps) == 2
    assert pack.lesson_plan_objectives[0]["lesson_objective_id"] == "obj01"
    assert pack.steps[0].blocks
