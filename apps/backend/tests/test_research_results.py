"""Research-view results aggregation: per-condition rater-score series + replay."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.domains.experiments.application.research_results import ResearchResultsService


class _ExpRepo:
    def __init__(self, experiment, executions, runs, packets):
        self._experiment = experiment
        self._executions = executions
        self._runs = runs
        self._packets = packets

    async def get_experiment(self, db, experiment_id):
        return self._experiment

    async def list_executions_for_experiment(self, db, experiment_db_id):
        return self._executions

    async def list_condition_runs(self, db, execution_db_id):
        return [r for r in self._runs if r.execution_db_id == execution_db_id]

    async def list_packets(self, db, execution_db_id):
        return [p for p in self._packets if p.execution_db_id == execution_db_id]


class _EvalRepo:
    def __init__(self, ratings):
        self._ratings = ratings

    async def list_all_ratings_for_packets(self, db, *, evaluation_packet_db_ids):
        ids = set(evaluation_packet_db_ids)
        return [r for r in self._ratings if r.evaluation_packet_db_id in ids]


@pytest.mark.asyncio
async def test_aggregates_h1_per_condition_and_replay():
    experiment = SimpleNamespace(id="E", experiment_id="EXP-1", experiment_code="CODE-1")
    execution = SimpleNamespace(id="EX")
    runs = [
        SimpleNamespace(
            experiment_condition_run_id=f"R-{code}", execution_db_id="EX", hypothesis="H1",
            condition_code=code, learner_id=None, status="succeeded", artefact_id=f"AT-{code}",
            model_name="m", prompt_version="2026-06-01", retrieval_corpus_version="c1",
            condition_profile_json={"condition_code": code}, validation_result_json=None,
        )
        for code in ("C0", "C1", "C2", "C3")
    ]
    packets = [
        SimpleNamespace(id=f"P-{code}", execution_db_id="EX", hypothesis="H1",
                        primary_condition_run_id=f"R-{code}")
        for code in ("C0", "C1", "C2", "C3")
    ]
    ratings = [
        SimpleNamespace(
            evaluation_packet_db_id="P-C3", hypothesis="H1", overall_score=4.0,
            rubric_scores_json={"objective_coverage": 4, "scope_compliance": 4,
                                "textbook_factual_fidelity": 4, "pedagogical_appropriateness": 4},
        ),
        SimpleNamespace(
            evaluation_packet_db_id="P-C0", hypothesis="H1", overall_score=2.0,
            rubric_scores_json={"objective_coverage": 2, "scope_compliance": 2,
                                "textbook_factual_fidelity": 2, "pedagogical_appropriateness": 2},
        ),
    ]
    svc = ResearchResultsService(
        experiment_repository=_ExpRepo(experiment, [execution], runs, packets),
        evaluation_repository=_EvalRepo(ratings),
    )
    res = await svc.build(db=None, experiment_id="EXP-1")
    assert res["found"] is True
    assert res["condition_run_count"] == 4 and res["packet_count"] == 4 and res["rating_count"] == 2
    h1 = {s["condition_code"]: s for s in res["h1"]["series"]}
    assert [s["condition_code"] for s in res["h1"]["series"]] == ["C0", "C1", "C2", "C3"]
    assert h1["C0"]["mean_overall"] == 2.0 and h1["C0"]["n_ratings"] == 1
    assert h1["C3"]["mean_overall"] == 4.0
    assert h1["C1"]["mean_overall"] is None  # no ratings for C1
    assert h1["C3"]["criteria"]["objective_coverage"] == 4.0
    # replay carries reproducibility data
    assert len(res["replay"]) == 4
    assert res["replay"][0]["model_name"] == "m"
    assert res["replay"][0]["prompt_version"] == "2026-06-01"
    assert res["replay"][0]["condition_profile"] == {"condition_code": "C0"}


@pytest.mark.asyncio
async def test_missing_experiment_returns_found_false():
    svc = ResearchResultsService(
        experiment_repository=_ExpRepo(None, [], [], []),
        evaluation_repository=_EvalRepo([]),
    )
    res = await svc.build(db=None, experiment_id="nope")
    assert res["found"] is False
