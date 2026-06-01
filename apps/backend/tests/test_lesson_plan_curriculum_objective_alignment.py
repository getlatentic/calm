"""Regression test for curated curriculum_objective_id alignment (M1).

The session-plan validator requires every
``lesson_plan_objective.curriculum_objective_id`` to be present in the plan's
``curriculum_objectives[]``. On the authoritative curated path the lesson
objectives carry the expert-curated ``curriculum_objective_id`` (a different
namespace from the request's ``cur_objNN`` ids), so the assembler must augment
the plan's ``curriculum_objectives`` with any cited-but-missing ids. On the LLM
path the request already covers the cited ids, so augmentation is a no-op.

These tests exercise ``SessionPlanAssembler.build_content`` directly with a
minimal duck-typed inputs/artifacts pair (no LLM, no DB).
"""

from __future__ import annotations

from types import SimpleNamespace

from app.domains.artefacts.types.lesson_plan.drafting.application.runtime.assembly import (
    SessionPlanAssembler,
)
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    LessonPlanObjective,
)


def _lesson_objective(
    *,
    lesson_objective_id: str,
    curriculum_objective_id: str,
    curriculum_objective_text: str,
    order: int,
) -> LessonPlanObjective:
    return LessonPlanObjective.model_validate(
        {
            "lesson_objective_id": lesson_objective_id,
            "objective_text": f"Lesson objective {order}",
            "objective_order": order,
            "curriculum_objective_id": curriculum_objective_id,
            "curriculum_objective_text": curriculum_objective_text,
            "kc_type": "concept",
            "kc_focus": f"focus {order}",
        }
    )


def _inputs(curriculum_objective_payloads: list[dict]) -> object:
    return SimpleNamespace(
        curriculum_objective_payloads=lambda: list(curriculum_objective_payloads),
    )


def test_curated_ids_absent_from_request_are_appended() -> None:
    """Curated lesson objectives cite ids not in the request -> appended."""
    inputs = _inputs(
        [
            {
                "curriculum_objective_id": "cur_obj01",
                "objective_text": "Performance objective from request",
                "objective_order": 1,
            }
        ]
    )
    artifacts = SimpleNamespace(
        lesson_plan_objectives=[
            _lesson_objective(
                lesson_objective_id="lop01",
                curriculum_objective_id="co-area-1",
                curriculum_objective_text="Find the area of a triangle",
                order=1,
            ),
            _lesson_objective(
                lesson_objective_id="lop02",
                curriculum_objective_id="co-area-2",
                curriculum_objective_text="Find the area of a circle",
                order=2,
            ),
        ]
    )

    aligned = SessionPlanAssembler._aligned_curriculum_objectives(
        inputs=inputs,
        artifacts=artifacts,
    )

    aligned_ids = [item["curriculum_objective_id"] for item in aligned]
    # request id retained; both curated ids appended
    assert aligned_ids == ["cur_obj01", "co-area-1", "co-area-2"]
    # every cited curriculum_objective_id is now present (the validator's rule)
    cited = {o.curriculum_objective_id for o in artifacts.lesson_plan_objectives}
    assert cited <= set(aligned_ids)
    # appended entries carry the curated objective text and contiguous order
    appended = {item["curriculum_objective_id"]: item for item in aligned}
    assert appended["co-area-1"]["objective_text"] == "Find the area of a triangle"
    assert [item["objective_order"] for item in aligned] == [1, 2, 3]


def test_llm_path_request_already_covers_ids_is_noop() -> None:
    """When lesson objectives cite request ids, the list is unchanged."""
    request_objectives = [
        {
            "curriculum_objective_id": "cur_obj01",
            "objective_text": "Understand fractions",
            "objective_order": 1,
        },
        {
            "curriculum_objective_id": "cur_obj02",
            "objective_text": "Convert fractions",
            "objective_order": 2,
        },
    ]
    inputs = _inputs(request_objectives)
    artifacts = SimpleNamespace(
        lesson_plan_objectives=[
            _lesson_objective(
                lesson_objective_id="lop01",
                curriculum_objective_id="cur_obj01",
                curriculum_objective_text="Understand fractions",
                order=1,
            ),
            _lesson_objective(
                lesson_objective_id="lop02",
                curriculum_objective_id="cur_obj02",
                curriculum_objective_text="Convert fractions",
                order=2,
            ),
        ]
    )

    aligned = SessionPlanAssembler._aligned_curriculum_objectives(
        inputs=inputs,
        artifacts=artifacts,
    )

    assert aligned == request_objectives


def test_mixed_some_cited_ids_missing() -> None:
    """A mix: one cited id is in the request, one is not -> only the missing one is added."""
    inputs = _inputs(
        [
            {
                "curriculum_objective_id": "cur_obj01",
                "objective_text": "Known objective",
                "objective_order": 1,
            }
        ]
    )
    artifacts = SimpleNamespace(
        lesson_plan_objectives=[
            _lesson_objective(
                lesson_objective_id="lop01",
                curriculum_objective_id="cur_obj01",
                curriculum_objective_text="Known objective",
                order=1,
            ),
            _lesson_objective(
                lesson_objective_id="lop02",
                curriculum_objective_id="co-new",
                curriculum_objective_text="New curated objective",
                order=2,
            ),
        ]
    )

    aligned = SessionPlanAssembler._aligned_curriculum_objectives(
        inputs=inputs,
        artifacts=artifacts,
    )
    aligned_ids = [item["curriculum_objective_id"] for item in aligned]
    assert aligned_ids == ["cur_obj01", "co-new"]
