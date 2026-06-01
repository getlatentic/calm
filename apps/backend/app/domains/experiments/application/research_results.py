"""Research-view results aggregation (replay + comparison graphs).

Aggregates an experiment's rater scores per condition (C0-C3 for H1, P0/P1 for H2)
into graph-ready series, and surfaces the per-run reproducibility/replay data
(condition profile, validation result, model/prompt/corpus versions). This is the
data the research view renders: the experiment's replay + the score comparison.

Pure aggregation over repository reads; no LLM, no mutation.
"""

from __future__ import annotations

from collections import defaultdict
from statistics import mean

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.domain import ConditionCode, Hypothesis
from app.domains.experiments.infrastructure.models import (
    EvaluationPacket,
    ExperimentConditionRun,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.json_types import JsonObject

H1_CRITERIA = (
    "objective_coverage",
    "scope_compliance",
    "textbook_factual_fidelity",
    "pedagogical_appropriateness",
)
H2_CRITERIA = (
    "learner_state_suitability",
    "scaffolding_or_didactical_appropriateness",
    "misconception_targeted_support",
    "objective_preservation",
)


def _round(value: float | None) -> float | None:
    return round(value, 3) if value is not None else None


class ResearchResultsService:
    """Builds the research-view results bundle for one experiment."""

    def __init__(
        self,
        experiment_repository: ExperimentRepository | None = None,
        evaluation_repository: EvaluationRepository | None = None,
    ) -> None:
        self.experiment_repository = experiment_repository or ExperimentRepository()
        self.evaluation_repository = evaluation_repository or EvaluationRepository()

    async def build(self, *, db: AsyncSession, experiment_id: str) -> JsonObject:
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            return {"experiment_id": experiment_id, "found": False}

        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        runs: list[ExperimentConditionRun] = []
        packets: list[EvaluationPacket] = []
        for execution in executions:
            runs.extend(await self.experiment_repository.list_condition_runs(db, execution.id))
            packets.extend(await self.experiment_repository.list_packets(db, execution.id))

        ratings = await self.evaluation_repository.list_all_ratings_for_packets(
            db, evaluation_packet_db_ids=[packet.id for packet in packets]
        )

        return {
            "experiment_id": experiment_id,
            "experiment_code": experiment.experiment_code,
            "found": True,
            "execution_count": len(executions),
            "condition_run_count": len(runs),
            "packet_count": len(packets),
            "rating_count": len(ratings),
            "h1": self._hypothesis_block(Hypothesis.H1, runs, packets, ratings),
            "h2": self._hypothesis_block(Hypothesis.H2, runs, packets, ratings),
            "replay": self._replay(runs),
        }

    def _hypothesis_block(
        self,
        hypothesis: Hypothesis,
        runs: list[ExperimentConditionRun],
        packets: list[EvaluationPacket],
        ratings: list,
    ) -> JsonObject:
        criteria = H1_CRITERIA if hypothesis == Hypothesis.H1 else H2_CRITERIA
        # packet -> primary condition run -> condition_code (for grouping scores).
        run_by_id = {run.experiment_condition_run_id: run for run in runs}
        packet_condition: dict = {}
        for packet in packets:
            if packet.hypothesis != hypothesis.value:
                continue
            run = run_by_id.get(packet.primary_condition_run_id)
            if run is not None:
                packet_condition[packet.id] = run.condition_code

        overall_by_condition: dict[str, list[float]] = defaultdict(list)
        criteria_by_condition: dict[str, dict[str, list[float]]] = defaultdict(
            lambda: defaultdict(list)
        )
        for rating in ratings:
            if rating.hypothesis != hypothesis.value:
                continue
            condition = packet_condition.get(rating.evaluation_packet_db_id)
            if condition is None:
                continue
            overall_by_condition[condition].append(float(rating.overall_score))
            for criterion in criteria:
                value = (rating.rubric_scores_json or {}).get(criterion)
                if isinstance(value, (int, float)):
                    criteria_by_condition[condition][criterion].append(float(value))

        ordered = self._condition_order(hypothesis)
        series = []
        for condition in ordered:
            overalls = overall_by_condition.get(condition, [])
            series.append(
                {
                    "condition_code": condition,
                    "n_ratings": len(overalls),
                    "mean_overall": _round(mean(overalls)) if overalls else None,
                    "criteria": {
                        criterion: _round(mean(values)) if values else None
                        for criterion, values in (
                            (c, criteria_by_condition.get(condition, {}).get(c, []))
                            for c in criteria
                        )
                    },
                }
            )
        return {"criteria": list(criteria), "series": series}

    def _condition_order(self, hypothesis: Hypothesis) -> list[str]:
        if hypothesis == Hypothesis.H1:
            h1 = (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)
            return [code.value for code in h1]
        return [code.value for code in (ConditionCode.P0, ConditionCode.P1)]

    def _replay(self, runs: list[ExperimentConditionRun]) -> list[JsonObject]:
        """Per-run reproducibility/replay record for the research replay panel."""
        replay: list[JsonObject] = []
        for run in runs:
            replay.append(
                {
                    "experiment_condition_run_id": run.experiment_condition_run_id,
                    "hypothesis": run.hypothesis,
                    "condition_code": run.condition_code,
                    "learner_id": run.learner_id,
                    "status": run.status,
                    "artefact_id": run.artefact_id,
                    "model_name": run.model_name,
                    "prompt_version": run.prompt_version,
                    "retrieval_corpus_version": run.retrieval_corpus_version,
                    "condition_profile": run.condition_profile_json,
                    "validation_result": run.validation_result_json,
                }
            )
        return replay
