"""The plan's models show the model clean field names and store the canonical ones."""

from __future__ import annotations

from calm.lesson_plan.session_plan import PlanStep


def test_aliased_models_round_trip_clean_for_lm_canonical_for_storage() -> None:
    """The alias contract the LM-input builders rely on, in both directions.

    Input payloads are dumped by_alias=True so the model sees clean names; the
    same model dumped by field name (storage default) stays canonical. A bug in
    either direction reintroduces the input/output vocabulary mismatch that made
    the model waste a turn "repairing" field names.
    """
    step = PlanStep.model_validate(
        {
            "step_id": "s1",
            "step_kind": "core",
            "kc_type": "concept",
            "lesson_objective_id": "lo1",
            "title": "T",
            "content": "C",
            "blocks": [{"id": "b1", "type": "explanation", "content": "x"}],
            "estimated_minutes": 5,
        }
    )
    lm_facing = step.model_dump(mode="json", by_alias=True)
    assert "knowledge_type" in lm_facing and "step_role" in lm_facing
    assert "kc_type" not in lm_facing and "step_kind" not in lm_facing

    stored = step.model_dump(mode="json")  # by_alias defaults False
    assert "kc_type" in stored and "step_kind" in stored
    assert "knowledge_type" not in stored and "step_role" not in stored
