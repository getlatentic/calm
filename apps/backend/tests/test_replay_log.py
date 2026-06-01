"""Replayable production log (owner mandate: deterministic re-derivation/audit)."""

from __future__ import annotations

from app.domains.artefacts.core.application.replay_log import (
    REPLAY_LOG_VERSION,
    build_replay_log,
    stable_hash,
)


def _log(**overrides) -> dict:
    base = dict(
        artefact_type="post_class_review_pack",
        scope="learner_level",
        plan_version_id="LPV-1",
        model_name="openrouter/openai/gpt-oss-120b",
        prompt_version="2026-06-01",
        corpus_version="jss1-math-2026-05",
        generated_at="2026-06-01T00:00:00+00:00",
        inputs={"session_plan": {"subtopic": "Area"}, "artefact_plan_json": {"steps": []}},
    )
    base.update(overrides)
    return build_replay_log(**base)


def test_replay_log_captures_required_provenance():
    log = _log()
    assert log["replay_log_version"] == REPLAY_LOG_VERSION
    assert log["versions"] == {
        "model_name": "openrouter/openai/gpt-oss-120b",
        "prompt_version": "2026-06-01",
        "corpus_version": "jss1-math-2026-05",
    }
    assert log["inputs_hash"] == stable_hash(log["inputs"])
    assert log["replay_key"]


def test_replay_key_is_deterministic_for_same_inputs():
    assert _log()["replay_key"] == _log()["replay_key"]


def test_replay_key_changes_with_inputs():
    a = _log()
    b = _log(inputs={"session_plan": {"subtopic": "Perimeter"}, "artefact_plan_json": {}})
    assert a["replay_key"] != b["replay_key"]


def test_replay_key_changes_with_corpus_version():
    a = _log()
    b = _log(corpus_version="jss1-math-2026-06")
    assert a["replay_key"] != b["replay_key"]


def test_condition_profile_and_learner_state_recorded():
    profile = {"condition_code": "P1", "personalisation": {"mode": "objective_indexed"}}
    state = {"objective_states": [{"lesson_objective_id": "lop01", "band": "remediate"}]}
    log = _log(condition_profile=profile, learner_state=state)
    assert log["condition_profile"] == profile
    assert log["learner_state"] == state
    # learner state participates in the replay key
    assert log["replay_key"] != _log(condition_profile=profile)["replay_key"]


def test_stable_hash_is_order_independent():
    assert stable_hash({"a": 1, "b": 2}) == stable_hash({"b": 2, "a": 1})
