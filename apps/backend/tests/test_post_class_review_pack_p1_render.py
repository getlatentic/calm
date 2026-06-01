"""P1 personalisation runs in the render path (M4/M5 wiring).

A learner-level plan with objective-indexed state carries the objective_state +
policy on its sections; render_artefact must invoke the section personaliser for
those sections (P1) and use its output, while leaving non-personalised sections
on their base blocks (P0-style).
"""

from __future__ import annotations

import pytest

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.artefacts.types.post_class_review_pack.application.builder import (
    PostClassReviewPackBuilder,
)
from app.domains.learner_state.domain.models import LearnerState, ObjectiveLearnerState
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView


def _session_plan() -> SessionPlanView:
    return SessionPlanView.model_validate(
        {
            "subject": "Mathematics",
            "track": "core",
            "grade": "JSS1",
            "term": "Third Term",
            "week": 1,
            "topic": "Plane Shapes",
            "subtopic": "Area of regular plane shapes",
            "curriculum_objectives": [
                {
                    "curriculum_objective_id": "co-1",
                    "objective_text": "Find the area of regular plane shapes",
                    "objective_order": 1,
                }
            ],
            "lesson_plan_objectives": [
                {
                    "lesson_objective_id": "lop01",
                    "curriculum_objective_id": "co-1",
                    "objective_text": "Find the area of a rectangle",
                    "objective_order": 1,
                    "curriculum_objective_text": "Area",
                    "kc_type": "procedure",
                    "kc_focus": "area of rectangle",
                }
            ],
            "steps": [
                {
                    "step_id": "s1",
                    "step_kind": "core",
                    "instructional_type": "explain_example_practice",
                    "kc_type": "procedure",
                    "lesson_objective_id": "lop01",
                    "title": "Area of a rectangle",
                    "content": "Area = length x width.",
                    "estimated_minutes": 15,
                },
                {
                    "step_id": "s2",
                    "step_kind": "evaluation",
                    "instructional_type": "check",
                    "lesson_objective_id": None,
                    "title": "Check",
                    "content": "Quick check.",
                    "estimated_minutes": 5,
                },
            ],
        }
    )


class _FakeItemWriter:
    async def write_items(self, *args: object, **kwargs: object) -> list[JsonObject]:
        return [{"id": "BASE-1", "type": "explanation", "content": "Base explanation."}]


class _FakePersonaliser:
    def __init__(self) -> None:
        self.calls: list[str] = []

    async def personalise_section(self, *, base_section, objective_state, policy=None):
        self.calls.append(base_section.lesson_objective_id)
        return [
            {
                "id": "P1-1",
                "type": "explanation",
                "content": f"Personalised for band={objective_state.band}.",
            }
        ]


@pytest.mark.asyncio
async def test_p1_render_personalises_section_with_objective_state():
    personaliser = _FakePersonaliser()
    builder = PostClassReviewPackBuilder(
        block_writer=_FakeItemWriter(),
        section_personaliser=personaliser,
    )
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
                )
            ],
        ),
    )
    pack = await builder.render_artefact(
        artefact_id="AR-1",
        artefact_scope=ArtefactScope.LEARNER_LEVEL,
        plan_version_id="LPV-1",
        plan=learner_plan,
        job_id="ABJ-1",
    )
    # personaliser invoked for the objective-indexed section
    assert personaliser.calls == ["lop01"]
    core_step = next(s for s in pack.steps if s.step_id == "s1")
    block = core_step.blocks[0]
    assert getattr(block, "content", "") == "Personalised for band=remediate."


@pytest.mark.asyncio
async def test_p0_style_no_objective_state_skips_personaliser():
    personaliser = _FakePersonaliser()
    builder = PostClassReviewPackBuilder(
        block_writer=_FakeItemWriter(),
        section_personaliser=personaliser,
    )
    class_level = builder.build_class_level_plan(
        artefact_plan_id="AP-CLASS", plan_version_id="LPV-1", session_plan=_session_plan()
    )
    # no objective_states -> legacy/base path, personaliser must NOT be called
    learner_plan = builder.build_learner_level_plan(
        artefact_plan_id="AP-LRN",
        class_level_plan=class_level,
        learner_state=LearnerState(student_id="ST-1"),
    )
    pack = await builder.render_artefact(
        artefact_id="AR-2",
        artefact_scope=ArtefactScope.LEARNER_LEVEL,
        plan_version_id="LPV-1",
        plan=learner_plan,
        job_id="ABJ-2",
    )
    assert personaliser.calls == []
    core_step = next(s for s in pack.steps if s.step_id == "s1")
    assert getattr(core_step.blocks[0], "content", "") == "Base explanation."
