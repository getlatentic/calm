"""Statistics + results reads for the evaluation dashboard.

H1/H2 hypothesis tests, inter-rater reliability, rating-progress summaries and the
investigation roll-up — split out of the evaluation service so each stays focused.
"""

from __future__ import annotations

import math
import uuid
from collections import defaultdict
from typing import TYPE_CHECKING

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application import statistics as st
from app.domains.evaluation.application.constants import (
    _SOURCE_AUDIT_CRITERION_IDS,
    H1_RUBRIC,
)
from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.experiment_packets import (
    load_executions_packets_run_codes,
)
from app.domains.evaluation.application.ports import EvaluationRepositoryPort
from app.domains.evaluation.application.rating_metrics import (
    h2_pack_section_means,
    is_synthetic,
    mean_score,
)
from app.domains.evaluation.application.result_schemas import (
    ExperimentRatingsSummary,
    ExperimentStatistics,
    InvestigationResultsRollup,
    SourceAuditDescriptives,
)
from app.domains.evaluation.infrastructure.models import (
    EvaluationPacket,
    EvaluationRating,
)
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.conditions.profiles import (
    condition_codes,
    h1_main_condition_codes,
)
from app.shared.experiment_enums import Hypothesis
from app.shared.json_types import JsonObject, JsonValue

if TYPE_CHECKING:
    from app.domains.experiments.infrastructure.models import ExperimentExecution


def _contrast(treatment: list[float], baseline: list[float]) -> JsonObject | None:
    if not treatment or not baseline:
        return None
    return {
        "mean_diff": round(sum(treatment) / len(treatment) - sum(baseline) / len(baseline), 4),
        "mann_whitney_p": st.mann_whitney_p(treatment, baseline),
        "cliffs_delta": st.cliffs_delta(treatment, baseline),
        "cohens_d": st.cohens_d(treatment, baseline),
    }


def _with_ci(scores: list[float]) -> JsonObject:
    summary = st.summarize(scores)
    n = summary.get("n") or 0
    std = summary.get("std")
    summary["ci"] = (
        round(1.96 * float(std) / math.sqrt(n), 4)
        if (std and isinstance(n, int) and n > 1)
        else 0.0
    )
    return summary


def _build_h1(
    ratings: list[EvaluationRating],
    cond_scores: dict[str, list[float]],
    packet_code: dict[uuid.UUID, str | None],
    h1_codes: list[str],
) -> tuple[dict[str, object], int]:
    """H1 grounding-ablation block (C0-C3): per-condition CIs, per-dimension means,.

    adjacent pairwise effects, omnibus Kruskal-Wallis, and the C0-vs-strongest effect.
    """
    dimension_ids = [str(criterion["criterion_id"]) for criterion in H1_RUBRIC]
    dim_scores: dict[tuple[str, str], list[float]] = defaultdict(list)
    for rating in ratings:
        if rating.hypothesis != Hypothesis.H1:
            continue
        code = packet_code.get(rating.evaluation_packet_db_id)
        rubric = rating.rubric_scores or {}
        if not code or not isinstance(rubric, dict):
            continue
        for criterion_id, value in rubric.items():
            if isinstance(value, (int, float)):
                dim_scores[(str(criterion_id), code)].append(float(value))
    dimensions = {
        criterion_id: {
            code: mean_score(dim_scores.get((criterion_id, code), [])) for code in h1_codes
        }
        for criterion_id in dimension_ids
    }
    contrasts: list[JsonObject] = []
    for previous, current in zip(h1_codes, h1_codes[1:], strict=False):
        effect = _contrast(cond_scores.get(current, []), cond_scores.get(previous, []))
        if effect:
            contrasts.append({"from": previous, "to": current, **effect})
    n_ratings = sum(len(cond_scores.get(code, [])) for code in h1_codes)
    h1: dict[str, object] = {
        "conditions": {code: _with_ci(cond_scores.get(code, [])) for code in h1_codes},
        "dimensions": dimensions,
        "contrasts": contrasts,
        "kruskal_p": st.kruskal_p([cond_scores.get(code, []) for code in h1_codes]),
        "c0_vs_strongest": _contrast(
            cond_scores.get(h1_codes[-1], []) if h1_codes else [],
            cond_scores.get("C0", []),
        ),
        "n_ratings": n_ratings,
    }
    return h1, n_ratings


def _build_h2_paired(
    ratings: list[EvaluationRating],
    packet_focal: dict[uuid.UUID, str | None],
) -> JsonObject:
    """Within-rating PAIRED P0 (base) vs P1 (candidate) comparison.

    The personalisation test proper: each H2 rating scores BOTH the base pack (P0)
    and the personalised pack (P1) for the same focal learner, so P0 and P1 are
    paired by rating (same rater, same packet). Aggregates the per-rating pack means
    into a paired contrast — Wilcoxon signed-rank + Cliff's delta — plus per-focal
    paired means. Ratings without base scores (legacy candidate-only) are skipped.
    """
    p0_means: list[float] = []
    p1_means: list[float] = []
    focal_pairs: dict[str, tuple[list[float], list[float]]] = defaultdict(lambda: ([], []))
    for rating in ratings:
        if rating.hypothesis != Hypothesis.H2:
            continue
        base_mean, candidate_mean = h2_pack_section_means(rating)
        if base_mean is None or candidate_mean is None:
            continue
        p0_means.append(base_mean)
        p1_means.append(candidate_mean)
        focal = packet_focal.get(rating.evaluation_packet_db_id)
        if focal:
            focal_pairs[focal][0].append(base_mean)
            focal_pairs[focal][1].append(candidate_mean)
    by_focal: list[JsonValue] = [
        {"label": focal, "p0": mean_score(base), "p1": mean_score(candidate)}
        for focal, (base, candidate) in sorted(focal_pairs.items())
    ]
    return {
        "n_pairs": len(p0_means),
        "p0": _with_ci(p0_means),
        "p1": _with_ci(p1_means),
        "mean_diff": round(sum(p1_means) / len(p1_means) - sum(p0_means) / len(p0_means), 4)
        if p0_means
        else None,
        "wilcoxon_p": st.wilcoxon_p(p1_means, p0_means),
        "cliffs_delta": st.cliffs_delta(p1_means, p0_means),
        "by_focal": by_focal,
    }


def _build_h2(
    ratings: list[EvaluationRating],
    cond_scores: dict[str, list[float]],
    packet_code: dict[uuid.UUID, str | None],
    packet_focal: dict[uuid.UUID, str | None],
    h2_codes: list[str],
) -> tuple[dict[str, object], int]:
    """H2 personalisation block: per-focal-learner P0->P1 pairs + the P1-vs-P0 effect.

    ``p1_vs_p0`` / ``pairs`` are the legacy separate-packet contrast (P0 and P1 as
    distinct condition packets). ``paired_p0_p1`` is the within-rating paired contrast
    built from each rating's base + candidate pack scores — the design where one rater
    scores both packs for the same learner.
    """
    focal_cond: dict[tuple[str, str], list[float]] = defaultdict(list)
    for rating in ratings:
        if rating.hypothesis != Hypothesis.H2:
            continue
        code = packet_code.get(rating.evaluation_packet_db_id)
        focal = packet_focal.get(rating.evaluation_packet_db_id)
        if code and focal:
            focal_cond[(focal, code)].append(float(rating.overall_score))
    pairs: list[JsonObject] = []
    for focal in sorted({focal for (focal, _code) in focal_cond}):
        p0 = focal_cond.get((focal, "P0"))
        p1 = focal_cond.get((focal, "P1"))
        if p0 and p1:
            pairs.append({"label": focal, "p0": mean_score(p0), "p1": mean_score(p1)})
    n_ratings = sum(len(cond_scores.get(code, [])) for code in h2_codes)
    h2: dict[str, object] = {
        "conditions": {code: _with_ci(cond_scores.get(code, [])) for code in h2_codes},
        "pairs": pairs,
        "p1_vs_p0": _contrast(cond_scores.get("P1", []), cond_scores.get("P0", [])),
        "paired_p0_p1": _build_h2_paired(ratings, packet_focal),
        "n_ratings": n_ratings,
    }
    return h2, n_ratings


def _inter_rater(ratings: list[EvaluationRating]) -> JsonObject:
    """Krippendorff's alpha over the rater x packet overall-score matrix."""
    rater_ids = sorted({rating.rater_db_id for rating in ratings}, key=str)
    item_ids = sorted({rating.evaluation_packet_db_id for rating in ratings}, key=str)
    item_index = {pid: i for i, pid in enumerate(item_ids)}
    rater_index = {rid: i for i, rid in enumerate(rater_ids)}
    matrix: list[list[float | None]] = [[None] * len(item_ids) for _ in rater_ids]
    for rating in ratings:
        matrix[rater_index[rating.rater_db_id]][item_index[rating.evaluation_packet_db_id]] = float(
            rating.overall_score
        )
    return {
        "krippendorff_alpha": st.krippendorff_alpha(matrix),
        "n_raters": len(rater_ids),
        "n_items": len(item_ids),
    }


def _underpowered_notes(
    synthetic_basis: bool, h1_n_ratings: int, h2_n_ratings: int, inter_rater: JsonObject
) -> list[str]:
    notes: list[str] = []
    if synthetic_basis:
        notes.append(
            "Shown from synthetic dry-run ratings (no expert ratings yet) — illustrative only."
        )
    if h1_n_ratings < 20:
        notes.append("H1 underpowered — few ratings per condition (pilot data).")
    if h2_n_ratings < 20:
        notes.append("H2 underpowered — few ratings per condition (pilot data).")
    if inter_rater["krippendorff_alpha"] is None:
        notes.append("Inter-rater alpha needs overlapping ratings from >= 2 raters.")
    return notes


class StatisticsApplicationService:
    def __init__(
        self,
        repository: EvaluationRepositoryPort | None = None,
        experiment_repository: ExperimentRepositoryPort | None = None,
    ) -> None:
        self.repository = repository or EvaluationRepository()
        self.experiment_repository = experiment_repository or ExperimentRepository()

    async def _batched_packets_and_expert_ratings_by_experiment(
        self,
        db: AsyncSession,
        *,
        experiment_ids: list[str],
    ) -> dict[str, tuple[list[EvaluationPacket], list[EvaluationRating]]]:
        """One round-trip per logical lookup, grouped by experiment public id.

        Replaces a per-experiment_id loop over ``_experiment_packets_and_ratings``
        (4 queries × N) with 4 queries total. Returned dict is keyed by
        ``experiment.experiment_id`` (public string id). Investigation rollups
        report expert ratings only — synthetic dry-run ratings are filtered
        out here.
        """
        experiments = await self.experiment_repository.list_experiments_by_public_ids(
            db, experiment_ids
        )
        experiment_by_db_id = {experiment.id: experiment for experiment in experiments}
        executions = await self.experiment_repository.list_executions_for_experiments(
            db, experiment_db_ids=list(experiment_by_db_id.keys())
        )
        execution_to_experiment_public_id = {
            execution.id: experiment_by_db_id[execution.experiment_db_id].experiment_id
            for execution in executions
            if execution.experiment_db_id in experiment_by_db_id
        }
        packets = await self.experiment_repository.list_packets_for_executions(
            db, execution_db_ids=[execution.id for execution in executions]
        )
        packet_to_experiment_public_id = {
            packet.id: execution_to_experiment_public_id[packet.execution_db_id]
            for packet in packets
            if packet.execution_db_id in execution_to_experiment_public_id
        }
        all_ratings = await self.repository.list_all_ratings_for_packets(
            db, evaluation_packet_db_ids=[packet.id for packet in packets]
        )
        expert_ratings = [r for r in all_ratings if not is_synthetic(r)]

        grouped: dict[str, tuple[list[EvaluationPacket], list[EvaluationRating]]] = {
            experiment_id: ([], []) for experiment_id in experiment_ids
        }
        for packet in packets:
            public_id = packet_to_experiment_public_id.get(packet.id)
            if public_id is not None and public_id in grouped:
                grouped[public_id][0].append(packet)
        for rating in expert_ratings:
            public_id = packet_to_experiment_public_id.get(rating.evaluation_packet_db_id)
            if public_id is not None and public_id in grouped:
                grouped[public_id][1].append(rating)
        return grouped

    async def _experiment_packets_and_ratings(
        self, db: AsyncSession, experiment_id: str
    ) -> tuple[list[EvaluationPacket], list[EvaluationRating], list[ExperimentExecution]]:
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        # Batched: one query for ALL packets across the executions (was N+1).
        packets = await self.experiment_repository.list_packets_for_executions(
            db, execution_db_ids=[execution.id for execution in executions]
        )
        ratings = await self.repository.list_all_ratings_for_packets(
            db, evaluation_packet_db_ids=[packet.id for packet in packets]
        )
        return packets, ratings, executions

    async def _packet_condition_codes(
        self,
        db: AsyncSession,
        packets: list[EvaluationPacket],
        executions: list[ExperimentExecution],
    ) -> dict[object, str | None]:
        """Map each packet id to its primary condition code (C0-C4 / P0-P1).

        Batched: one query for ALL condition runs across the executions (was N+1).
        """
        condition_runs = await self.experiment_repository.list_condition_runs_for_executions(
            db, execution_db_ids=[execution.id for execution in executions]
        )
        run_code = {run.experiment_condition_run_id: run.condition_code for run in condition_runs}
        return {packet.id: run_code.get(packet.primary_condition_run_id) for packet in packets}

    async def experiment_ratings_summary(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> ExperimentRatingsSummary:
        """Compute rater-rating progress for a study (drives the research results dashboard).

        Counts how many packets have been rated, by how many raters, and the mean scores.

        Top-level fields are **expert-only** (the reported numbers); synthetic dry-run
        ratings are excluded here and surfaced separately under ``synthetic`` as a
        clearly-labelled proxy.
        """
        packets, all_ratings, executions = await self._experiment_packets_and_ratings(
            db, experiment_id
        )
        expert = [r for r in all_ratings if not is_synthetic(r)]
        synthetic = [r for r in all_ratings if is_synthetic(r)]

        by_hypothesis: dict[str, JsonObject] = {}
        for hypothesis in (Hypothesis.H1.value, Hypothesis.H2.value):
            hyp_scores = [r.overall_score for r in expert if r.hypothesis == hypothesis]
            hyp_packets = [p for p in packets if p.hypothesis == hypothesis]
            by_hypothesis[hypothesis] = {
                "packet_count": len(hyp_packets),
                "rating_count": len(hyp_scores),
                "mean_overall": mean_score(hyp_scores),
            }

        synthetic_block: JsonObject | None = None
        if synthetic:
            packet_code = await self._packet_condition_codes(db, packets, executions)
            by_condition: dict[str, list[float]] = {}
            for rating in synthetic:
                code = packet_code.get(rating.evaluation_packet_db_id)
                if code:
                    by_condition.setdefault(code, []).append(rating.overall_score)
            synthetic_block = {
                "rating_count": len(synthetic),
                "rated_packet_count": len({r.evaluation_packet_db_id for r in synthetic}),
                "distinct_raters": len({r.rater_db_id for r in synthetic}),
                "mean_overall": mean_score([r.overall_score for r in synthetic]),
                "by_condition": {
                    code: mean_score(scores) for code, scores in sorted(by_condition.items())
                },
            }

        return ExperimentRatingsSummary.model_validate(
            {
                "experiment_id": experiment_id,
                "packet_count": len(packets),
                "rated_packet_count": len({r.evaluation_packet_db_id for r in expert}),
                "total_ratings": len(expert),
                "distinct_raters": len({r.rater_db_id for r in expert}),
                "mean_overall": mean_score([r.overall_score for r in expert]),
                "by_hypothesis": by_hypothesis,
                "synthetic": synthetic_block,
            }
        )

    async def experiment_statistics(
        self, *, db: AsyncSession, experiment_id: str
    ) -> ExperimentStatistics:
        """H1/H2 hypothesis tests + inter-rater reliability over an experiment's ratings.

        H1 = grounding ablation across C0-C3 (omnibus Kruskal-Wallis + C0-vs-C3 effect);
        H2 = personalisation P0 vs P1; reliability = Krippendorff's alpha over the
        rater x packet overall-score matrix. Underpowered until the full corpus is rated.
        """
        experiment, executions, packets, run_code = await load_executions_packets_run_codes(
            self.experiment_repository, db, experiment_id
        )
        all_ratings = await self.repository.list_all_ratings_for_packets(
            db, evaluation_packet_db_ids=[packet.id for packet in packets]
        )
        # Reported results are expert ratings only; fall back to synthetic ratings
        # (clearly flagged) when no expert ratings exist yet so the dashboard/story
        # charts render during the synthetic rehearsal.
        expert_ratings = [r for r in all_ratings if not is_synthetic(r)]
        synthetic_basis = not expert_ratings and any(is_synthetic(r) for r in all_ratings)
        ratings = expert_ratings if expert_ratings else [r for r in all_ratings if is_synthetic(r)]
        packet_code = {
            packet.id: run_code.get(packet.primary_condition_run_id) for packet in packets
        }
        packet_focal = {packet.id: packet.experiment_focal_case_id for packet in packets}
        cond_scores: dict[str, list[float]] = defaultdict(list)
        for rating in ratings:
            code = packet_code.get(rating.evaluation_packet_db_id)
            if code:
                cond_scores[code].append(float(rating.overall_score))

        h1_codes = [code.value for code in h1_main_condition_codes()]
        h2_codes = [code.value for code in condition_codes(Hypothesis.H2)]
        h1, h1_n_ratings = _build_h1(ratings, cond_scores, packet_code, h1_codes)
        h2, h2_n_ratings = _build_h2(ratings, cond_scores, packet_code, packet_focal, h2_codes)
        inter_rater = _inter_rater(ratings)
        source_audit = await self._source_audit_descriptives(db, executions=executions)
        return ExperimentStatistics.model_validate(
            {
                "experiment_id": experiment_id,
                "synthetic": synthetic_basis,
                "h1": h1,
                "h2": h2,
                "source_audit": source_audit,
                "inter_rater": inter_rater,
                "notes": _underpowered_notes(
                    synthetic_basis, h1_n_ratings, h2_n_ratings, inter_rater
                ),
            }
        )

    async def _source_audit_descriptives(
        self,
        db: AsyncSession,
        *,
        executions: list[ExperimentExecution],
    ) -> SourceAuditDescriptives:
        """Pass/partial/fail counts per criterion + mean score over the audit ratings."""
        items = await self.repository.list_audit_items_for_executions(
            db, execution_db_ids=[execution.id for execution in executions]
        )
        ratings = await self.repository.list_audit_ratings_for_items(
            db, audit_item_db_ids=[item.id for item in items]
        )
        criteria = {
            # "pass" is an audit-score bucket label, not a credential.
            criterion_id: {"fail": 0, "partial": 0, "pass": 0}  # nosec B105
            for criterion_id in _SOURCE_AUDIT_CRITERION_IDS
        }
        bucket = {0: "fail", 1: "partial", 2: "pass"}
        scores: list[float] = []
        for rating in ratings:
            scores.append(float(rating.source_grounding_score))
            for criterion_id in _SOURCE_AUDIT_CRITERION_IDS:
                value = int(getattr(rating, criterion_id))
                if value in bucket:
                    criteria[criterion_id][bucket[value]] += 1
        return SourceAuditDescriptives.model_validate(
            {
                "n_items": len(items),
                "n_ratings": len(ratings),
                "mean_score": mean_score(scores),
                "criteria": criteria,
            }
        )

    async def investigation_results_rollup(
        self,
        *,
        db: AsyncSession,
        investigation_id: str,
    ) -> InvestigationResultsRollup:
        """Roll up rater results across all experiments in an investigation's scope."""
        from app.domains.experiments.application.investigation_service import (
            InvestigationApplicationService,
        )

        investigations = InvestigationApplicationService(self.experiment_repository)
        investigation = await investigations.get_investigation(
            db=db, investigation_id=investigation_id
        )
        detail = await investigations.build_detail(db=db, investigation=investigation)
        raw_experiments = detail.get("experiments", [])
        experiment_ids = [
            str(row["experiment_id"])
            for row in (raw_experiments if isinstance(raw_experiments, list) else [])
            if isinstance(row, dict) and row.get("experiment_id")
        ]

        # Batched: 4 queries total across N experiments (was 4×N).
        packets_and_ratings_by_experiment = (
            await self._batched_packets_and_expert_ratings_by_experiment(
                db, experiment_ids=experiment_ids
            )
        )

        per_experiment: list[JsonObject] = []
        packet_count = 0
        rated_packet_count = 0
        all_scores: list[float] = []
        rater_db_ids: set[object] = set()
        for experiment_id in experiment_ids:
            experiment_packets, experiment_ratings = packets_and_ratings_by_experiment.get(
                experiment_id, ([], [])
            )
            scores = [rating.overall_score for rating in experiment_ratings]
            packet_count += len(experiment_packets)
            rated_packet_count += len(
                {rating.evaluation_packet_db_id for rating in experiment_ratings}
            )
            all_scores.extend(scores)
            rater_db_ids.update(rating.rater_db_id for rating in experiment_ratings)
            per_experiment.append(
                {
                    "experiment_id": experiment_id,
                    "packet_count": len(experiment_packets),
                    "rated_packet_count": len(
                        {r.evaluation_packet_db_id for r in experiment_ratings}
                    ),
                    "total_ratings": len(experiment_ratings),
                    "mean_overall": mean_score(scores),
                }
            )

        return InvestigationResultsRollup.model_validate(
            {
                "investigation_id": investigation_id,
                "experiment_count": len(experiment_ids),
                "packet_count": packet_count,
                "rated_packet_count": rated_packet_count,
                "total_ratings": len(all_scores),
                "distinct_raters": len(rater_db_ids),
                "mean_overall": mean_score(all_scores),
                "per_experiment": per_experiment,
            }
        )
