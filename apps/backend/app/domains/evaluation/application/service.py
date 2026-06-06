from __future__ import annotations

import hashlib
from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass
from typing import cast

from pydantic import BaseModel, ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.types.post_class_review_pack.schemas import PostClassReviewPack
from app.domains.evaluation.application import source_audit_builder
from app.domains.evaluation.application.export_schemas import (
    ExperimentDataset,
    H1RatingRow,
    H2RatingRow,
    RatingRowBase,
    SourceAuditRow,
)

# WeasyPrint is the active renderer for the expert rater packs (HTML/CSS -> PDF):
# it renders reading-note / excerpt markdown natively and carries full Unicode, so
# no ``■`` missing-glyph boxes. The reportlab modules (``audit_pack_pdf``,
# ``h1_worksheet_pdf``) are kept in place as a fallback; ``H1_MAJOR_ISSUE_FLAGS``
# still lives in (and is imported from) ``h1_worksheet_pdf`` as its source of truth.
from app.domains.evaluation.application.h1_worksheet_pdf import H1_MAJOR_ISSUE_FLAGS
from app.domains.evaluation.application.worksheet_html.audit_renderer import (
    render_source_audit_pack_html_pdf,
)
from app.domains.evaluation.application.worksheet_html.h2_renderer import (
    render_h2_worksheet_html_pdf,
)
from app.domains.evaluation.application.worksheet_html.renderer import (
    render_h1_worksheet_html_pdf,
)
from app.domains.evaluation.infrastructure.models import (
    EvaluationAuditItem,
    EvaluationAuditRating,
    EvaluationPacket,
    EvaluationRater,
    EvaluationRating,
)
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.application.service import (
    ExperimentApplicationService,
    ExperimentContext,
)
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
    ExperimentFocalCase,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.profiles import condition_codes, h1_main_condition_codes
from app.domains.expert_content.models.textbook import TextbookRecord
from app.shared.experiment_enums import FocalCaseType, Hypothesis
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_coerce import as_json_array, as_json_object, as_object
from app.shared.json_types import JsonObject, JsonValue
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now


def _int_or_none(value: object) -> int | None:
    """Coerce a JSON rubric score to int (1-5), or None (bool excluded)."""
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _float_or_none(value: object) -> float | None:
    """Coerce a JSON section score to float, or None (bool excluded)."""
    if isinstance(value, bool):
        return None
    return float(value) if isinstance(value, int | float) else None


def _str_or_none(value: object) -> str | None:
    """Coerce a JSON value to a non-empty str, or None."""
    return (value or None) if isinstance(value, str) else None

# Rater rubrics per the Final Evaluation Protocol (§6). H1 = 4 pack-level dimensions;
# H2 = 5 section-level dimensions. All scored 1-5. Textbook factual fidelity / source
# support are deliberately NOT H1 dimensions — they are checked in the separate
# source-grounding audit. There is no separate H2 clarity diagnostic.
H1_RUBRIC = (
    {
        "criterion_id": "objective_curriculum_alignment",
        "label": "Objective and curriculum alignment",
        "description": (
            "Does the reading note cover the intended lesson objectives and "
            "curriculum target?"
        ),
        "scale_min": 1,
        "scale_max": 5,
    },
    {
        "criterion_id": "taught_lesson_alignment",
        "label": "Taught-lesson alignment",
        "description": (
            "Does it reflect the taught lesson — its sequence, emphasis, activities, "
            "and expected depth?"
        ),
        "scale_min": 1,
        "scale_max": 5,
    },
    {
        "criterion_id": "scope_conceptual_correctness",
        "label": "Scope and conceptual correctness",
        "description": (
            "Does it stay within the expected lesson boundary and avoid "
            "conceptual/mathematical errors?"
        ),
        "scale_min": 1,
        "scale_max": 5,
    },
    {
        "criterion_id": "clarity_usefulness",
        "label": "Student-facing clarity and usefulness",
        "description": (
            "Can JSS1 learners understand and use it meaningfully as take-home review "
            "material?"
        ),
        "scale_min": 1,
        "scale_max": 5,
    },
)

H2_RUBRIC = (
    {
        "criterion_id": "learner_state_suitability",
        "label": "Learner-state suitability",
        "description": "Does this section match the learner's objective-level need?",
        "scale_min": 1,
        "scale_max": 5,
    },
    {
        "criterion_id": "scaffolding_appropriateness",
        "label": "Scaffolding appropriateness",
        "description": (
            "Is the amount of help, explanation, worked example, hint, or feedback suitable?"
        ),
        "scale_min": 1,
        "scale_max": 5,
    },
    {
        "criterion_id": "challenge_calibration",
        "label": "Challenge calibration",
        "description": "Is the difficulty too easy, too hard, or appropriate for the learner?",
        "scale_min": 1,
        "scale_max": 5,
    },
    {
        "criterion_id": "misconception_support",
        "label": "Misconception support",
        "description": (
            "If a misconception is recorded, does the section address it? Mark N/A if none."
        ),
        "scale_min": 1,
        "scale_max": 5,
    },
    {
        "criterion_id": "objective_preservation",
        "label": "Objective preservation",
        "description": (
            "Does the candidate preserve the base lesson objective and instructional scope?"
        ),
        "scale_min": 1,
        "scale_max": 5,
    },
)


def _rubric_for_display(rubric: tuple[Mapping[str, object], ...]) -> list[dict[str, object]]:
    """Attach a teacher-friendly ``display_label`` (from config) to each criterion.

    The technical ``label`` stays for the dataset/thesis; ``display_label`` is what
    raters see on the worksheet/form, sourced from ``CONFIG.rater_term_aliases``.
    """
    aliases = CONFIG.rater_term_aliases
    result: list[dict[str, object]] = []
    for criterion in rubric:
        criterion_id = str(criterion["criterion_id"])
        display_label = aliases.get(criterion_id, str(criterion["label"]))
        result.append({**criterion, "display_label": display_label})
    return result


# Source-grounding audit criteria (Final Evaluation Protocol §5), each scored 0/1/2:
# 0 = fail, 1 = partial, 2 = pass. Composite = mean of the four.
SOURCE_AUDIT_CRITERIA: tuple[JsonObject, ...] = (
    {
        "criterion_id": "source_relevance",
        "label": "Source relevance",
        "description": "Is the cited source about the same concept/objective as the excerpt?",
        "scale_min": 0,
        "scale_max": 2,
    },
    {
        "criterion_id": "support_sufficiency",
        "label": "Support sufficiency",
        "description": "Does the source actually support the generated claim/example/item?",
        "scale_min": 0,
        "scale_max": 2,
    },
    {
        "criterion_id": "faithfulness",
        "label": "Faithfulness",
        "description": (
            "Does the generated text avoid distorting the source or adding unsupported claims?"
        ),
        "scale_min": 0,
        "scale_max": 2,
    },
    {
        "criterion_id": "scope_correctness",
        "label": "Scope correctness",
        "description": "Is the source within the approved lesson/topic/scope boundary?",
        "scale_min": 0,
        "scale_max": 2,
    },
)
_SOURCE_AUDIT_CRITERION_IDS: tuple[str, ...] = (
    "source_relevance",
    "support_sufficiency",
    "faithfulness",
    "scope_correctness",
)


@dataclass(frozen=True)
class EvaluationApplicationError(Exception):
    status_code: int
    detail: str


def _mean_score(scores: list[float]) -> float | None:
    return round(sum(scores) / len(scores), 3) if scores else None


def _is_synthetic(rating: EvaluationRating) -> bool:
    """A rating produced by the synthetic-rater dry run (notes_json.synthetic == true).

    Synthetic ratings are a development proxy and must be excluded from every reported
    (expert) aggregate; they are surfaced separately, clearly labelled.
    """
    notes = rating.notes_json or {}
    return bool(notes.get("synthetic")) if isinstance(notes, Mapping) else False


@dataclass(frozen=True)
class OfflineRatingRow:
    """One row of an offline (bulk) rating import."""

    packet_code: str
    rater_name: str
    overall_score: float
    rubric_scores: dict[str, float]
    notes: str | None = None


@dataclass(frozen=True)
class PacketRuntimeContext:
    execution: ExperimentExecution
    experiment_context: ExperimentContext
    session_plan: SessionPlanView
    condition_runs: list[ExperimentConditionRun]
    run_by_id: dict[str, ExperimentConditionRun]
    focal_case_by_id: dict[str, ExperimentFocalCase]


def _json_object_list(value: JsonValue | None) -> list[JsonObject]:
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, dict)]


def _text_or_none(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    return text or None


class ExperimentStatistics(BaseModel):
    """H1/H2 hypothesis test + reliability summary (the statistics endpoint shape)."""

    experiment_id: str
    synthetic: bool
    h1: JsonObject
    h2: JsonObject
    source_audit: JsonObject
    teacher_validation: JsonObject
    inter_rater: JsonObject
    notes: list[str]


class SourceAuditDescriptives(BaseModel):
    """Pass/partial/fail counts per criterion + mean over the audit ratings."""

    n_items: int
    n_ratings: int
    mean_score: float | None
    criteria: JsonObject


def _string_list(value: object) -> list[str]:
    if not isinstance(value, list):
        return []
    items: list[str] = []
    for item in value:
        text = _text_or_none(item)
        if text is not None:
            items.append(text)
    return items


def _first_text(raw: JsonObject, keys: tuple[str, ...]) -> str | None:
    for key in keys:
        text = _text_or_none(raw.get(key))
        if text is not None:
            return text
    return None


def _mean(values: list[float]) -> float:
    if not values:
        raise EvaluationApplicationError(422, "empty_score_set")
    return sum(values) / len(values)


class EvaluationApplicationService:
    def __init__(
        self,
        repository: EvaluationRepository | None = None,
        experiment_repository: ExperimentRepository | None = None,
        experiment_service: ExperimentApplicationService | None = None,
        artefact_repository: ArtefactRepository | None = None,
    ) -> None:
        self.repository = repository or EvaluationRepository()
        self.experiment_repository = experiment_repository or ExperimentRepository()
        self.experiment_service = experiment_service or ExperimentApplicationService()
        self.artefact_repository = artefact_repository or ArtefactRepository()

    async def identify_rater(
        self,
        *,
        db: AsyncSession,
        display_name: str,
    ) -> EvaluationRater:
        normalized_name = display_name.strip()
        if len(normalized_name) < 2:
            raise EvaluationApplicationError(422, "rater_name_too_short")
        existing = await self.repository.get_rater_by_name(
            db,
            display_name=normalized_name,
        )
        if existing is not None:
            existing.updated_at = utc_now()
            return await self.repository.save_rater(db, existing)

        rater = EvaluationRater(
            rater_id=new_public_id(PublicIdPrefix.EVALUATION_RATER),
            display_name=normalized_name,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        return await self.repository.save_rater(db, rater)

    async def list_packet_queue(
        self,
        *,
        db: AsyncSession,
        hypothesis: Hypothesis,
        rater_id: str,
    ) -> list[dict[str, object]]:
        rater = await self._rater_or_error(db=db, rater_id=rater_id)
        packets = await self.repository.list_packets(db, hypothesis=hypothesis.value)
        ready_packets: list[EvaluationPacket] = []
        for packet in packets:
            if await self._packet_is_rater_ready(db=db, packet=packet):
                ready_packets.append(packet)
        ordered_packets = sorted(
            ready_packets,
            key=lambda packet: self._packet_sort_key(
                packet_code=packet.packet_code,
                rater_id=rater.rater_id,
            ),
        )
        ratings = {
            rating.evaluation_packet_db_id: rating
            for rating in await self.repository.list_ratings_for_packets(
                db,
                evaluation_packet_db_ids=[packet.id for packet in ordered_packets],
                rater_db_id=rater.id,
            )
        }
        return [
            self._queue_item_payload(
                packet=packet,
                rating=ratings.get(packet.id),
                rater_id=rater.rater_id,
            )
            for packet in ordered_packets
        ]

    async def get_packet_detail(
        self,
        *,
        db: AsyncSession,
        hypothesis: Hypothesis,
        evaluation_packet_id: str,
        rater_id: str,
    ) -> dict[str, object]:
        rater = await self._rater_or_error(db=db, rater_id=rater_id)
        packet = await self._packet_or_error(
            db=db,
            evaluation_packet_id=evaluation_packet_id,
        )
        if packet.hypothesis != hypothesis.value:
            raise EvaluationApplicationError(409, "packet_hypothesis_mismatch")

        runtime = await self._load_packet_runtime(db=db, packet=packet)
        rating = await self.repository.get_rating(
            db,
            evaluation_packet_db_id=packet.id,
            rater_db_id=rater.id,
        )

        if hypothesis == Hypothesis.H1:
            return await self._build_h1_packet_detail(
                db=db,
                packet=packet,
                runtime=runtime,
                rating=rating,
                rater_id=rater.rater_id,
            )

        return await self._build_h2_packet_detail(
            db=db,
            packet=packet,
            runtime=runtime,
            rating=rating,
            rater_id=rater.rater_id,
        )

    async def export_h1_packet_worksheet(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
        rater_id: str,
    ) -> tuple[bytes, str]:
        detail = await self.get_packet_detail(
            db=db,
            hypothesis=Hypothesis.H1,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
        )
        pdf_bytes = render_h1_worksheet_html_pdf(detail)
        packet_code = str(detail.get("packet_code") or evaluation_packet_id)
        return pdf_bytes, f"{packet_code}-worksheet.pdf"

    async def export_h2_packet_worksheet(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
        rater_id: str,
    ) -> tuple[bytes, str]:
        detail = await self.get_packet_detail(
            db=db,
            hypothesis=Hypothesis.H2,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
        )
        pdf_bytes = render_h2_worksheet_html_pdf(detail)
        packet_code = str(detail.get("packet_code") or evaluation_packet_id)
        return pdf_bytes, f"{packet_code}-h2-worksheet.pdf"

    async def save_rating(
        self,
        *,
        db: AsyncSession,
        hypothesis: Hypothesis,
        evaluation_packet_id: str,
        rater_id: str,
        rubric_scores: Mapping[str, int | float],
        section_scores: list[dict[str, object]] | None,
        diagnostic_scores: JsonObject | None,
        notes: JsonObject | None,
    ) -> dict[str, object]:
        rater = await self._rater_or_error(db=db, rater_id=rater_id)
        packet = await self._packet_or_error(
            db=db,
            evaluation_packet_id=evaluation_packet_id,
        )
        if packet.hypothesis != hypothesis.value:
            raise EvaluationApplicationError(409, "packet_hypothesis_mismatch")

        if hypothesis == Hypothesis.H1:
            h1_rubric = self._validate_h1_rubric_scores(rubric_scores)
            overall_score = _mean(list(h1_rubric.values()))
            normalized_rubric_scores: dict[str, float | None] = cast(
                "dict[str, float | None]", h1_rubric
            )
            normalized_section_scores = None
            normalized_diagnostic_scores = None
        else:
            runtime = await self._load_packet_runtime(db=db, packet=packet)
            (
                normalized_rubric_scores,
                normalized_section_scores,
                normalized_diagnostic_scores,
                overall_score,
            ) = await self._validate_h2_scores(
                db=db,
                packet=packet,
                runtime=runtime,
                section_scores=section_scores,
                diagnostic_scores=diagnostic_scores,
            )

        rating = await self.repository.get_rating(
            db,
            evaluation_packet_db_id=packet.id,
            rater_db_id=rater.id,
        )
        if rating is None:
            rating = EvaluationRating(
                rating_id=new_public_id(PublicIdPrefix.EVALUATION_RATING),
                evaluation_packet_db_id=packet.id,
                rater_db_id=rater.id,
                hypothesis=hypothesis.value,
                overall_score=overall_score,
                rubric_scores_json=normalized_rubric_scores,
                section_scores_json=normalized_section_scores,
                diagnostic_scores_json=normalized_diagnostic_scores,
                notes_json=notes,
                created_at=utc_now(),
                updated_at=utc_now(),
                submitted_at=utc_now(),
            )
        else:
            rating.hypothesis = hypothesis.value
            rating.overall_score = overall_score
            rating.rubric_scores_json = normalized_rubric_scores
            rating.section_scores_json = normalized_section_scores
            rating.diagnostic_scores_json = normalized_diagnostic_scores
            rating.notes_json = notes
            rating.updated_at = utc_now()
            rating.submitted_at = utc_now()
        persisted = await self.repository.save_rating(db, rating)
        payload = self._rating_payload(persisted, rater_id=rater.rater_id, packet=packet)
        if payload is None:
            raise EvaluationApplicationError(500, "rating_payload_missing")
        return payload

    async def summary(
        self,
        *,
        db: AsyncSession,
        artefact_id: str | None,
    ) -> JsonObject:
        events = await self.repository.list_events(db, artefact_id=artefact_id)
        counts = Counter(event.event_type for event in events)
        return {
            "artefact_id": artefact_id,
            "total_events": len(events),
            "by_type": dict(counts),
        }

    async def _experiment_packets_and_ratings(
        self, db: AsyncSession, experiment_id: str
    ) -> tuple[list[EvaluationPacket], list[EvaluationRating], list[ExperimentExecution]]:
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        packets: list[EvaluationPacket] = []
        for execution in executions:
            packets.extend(await self.experiment_repository.list_packets(db, execution.id))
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
        """Map each packet id to its primary condition code (C0-C4 / P0-P1)."""
        run_code: dict[str, str] = {}
        for execution in executions:
            for run in await self.experiment_repository.list_condition_runs(db, execution.id):
                run_code[run.experiment_condition_run_id] = run.condition_code
        return {packet.id: run_code.get(packet.primary_condition_run_id) for packet in packets}

    async def experiment_ratings_summary(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> JsonObject:
        """Rater-rating progress for a study (drives the research results dashboard):
        how many packets have been rated, by how many raters, and the mean scores.

        Top-level fields are **expert-only** (the reported numbers); synthetic dry-run
        ratings are excluded here and surfaced separately under ``synthetic`` as a
        clearly-labelled proxy.
        """
        packets, all_ratings, executions = await self._experiment_packets_and_ratings(
            db, experiment_id
        )
        expert = [r for r in all_ratings if not _is_synthetic(r)]
        synthetic = [r for r in all_ratings if _is_synthetic(r)]

        by_hypothesis: dict[str, JsonObject] = {}
        for hypothesis in (Hypothesis.H1.value, Hypothesis.H2.value):
            hyp_scores = [r.overall_score for r in expert if r.hypothesis == hypothesis]
            hyp_packets = [p for p in packets if p.hypothesis == hypothesis]
            by_hypothesis[hypothesis] = {
                "packet_count": len(hyp_packets),
                "rating_count": len(hyp_scores),
                "mean_overall": _mean_score(hyp_scores),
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
                "mean_overall": _mean_score([r.overall_score for r in synthetic]),
                "by_condition": {
                    code: _mean_score(scores) for code, scores in sorted(by_condition.items())
                },
            }

        return {
            "experiment_id": experiment_id,
            "packet_count": len(packets),
            "rated_packet_count": len({r.evaluation_packet_db_id for r in expert}),
            "total_ratings": len(expert),
            "distinct_raters": len({r.rater_db_id for r in expert}),
            "mean_overall": _mean_score([r.overall_score for r in expert]),
            "by_hypothesis": as_json_object(by_hypothesis),
            "synthetic": synthetic_block,
        }

    async def experiment_statistics(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> JsonObject:
        """H1/H2 hypothesis tests + inter-rater reliability over an experiment's ratings.

        H1 = grounding ablation across C0-C3 (omnibus Kruskal-Wallis + C0-vs-C3 effect);
        H2 = personalisation P0 vs P1; reliability = Krippendorff's alpha over the
        rater x packet overall-score matrix. Underpowered until the full corpus is rated.
        """
        from collections import defaultdict

        from app.domains.evaluation.application import statistics as st

        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        packets: list[EvaluationPacket] = []
        run_code: dict[str, str] = {}
        for execution in executions:
            packets.extend(await self.experiment_repository.list_packets(db, execution.id))
            for run in await self.experiment_repository.list_condition_runs(db, execution.id):
                run_code[run.experiment_condition_run_id] = run.condition_code
        all_ratings = await self.repository.list_all_ratings_for_packets(
            db, evaluation_packet_db_ids=[packet.id for packet in packets]
        )
        # Reported results are expert ratings only; fall back to synthetic ratings
        # (clearly flagged) when no expert ratings exist yet so the dashboard/story
        # charts render during the synthetic rehearsal.
        expert_ratings = [r for r in all_ratings if not _is_synthetic(r)]
        synthetic_basis = not expert_ratings and any(_is_synthetic(r) for r in all_ratings)
        ratings = expert_ratings if expert_ratings else [r for r in all_ratings if _is_synthetic(r)]
        packet_code = {
            packet.id: run_code.get(packet.primary_condition_run_id) for packet in packets
        }

        cond_scores: dict[str, list[float]] = defaultdict(list)
        for rating in ratings:
            code = packet_code.get(rating.evaluation_packet_db_id)
            if code:
                cond_scores[code].append(float(rating.overall_score))

        def contrast(treatment: list[float], baseline: list[float]) -> JsonObject | None:
            if not treatment or not baseline:
                return None
            return {
                "mean_diff": round(
                    sum(treatment) / len(treatment) - sum(baseline) / len(baseline), 4
                ),
                "mann_whitney_p": st.mann_whitney_p(treatment, baseline),
                "cliffs_delta": st.cliffs_delta(treatment, baseline),
                "cohens_d": st.cohens_d(treatment, baseline),
            }

        import math

        def with_ci(scores: list[float]) -> JsonObject:
            summary = st.summarize(scores)
            n = summary.get("n") or 0
            std = summary.get("std")
            summary["ci"] = (
                round(1.96 * float(std) / math.sqrt(n), 4)
                if (std and isinstance(n, int) and n > 1)
                else 0.0
            )
            return summary

        # H1 stats cover the main comparison only (C0–C3); C4 is separate governance.
        h1_codes = [code.value for code in h1_main_condition_codes()]
        h2_codes = [code.value for code in condition_codes(Hypothesis.H2)]

        # Per-dimension means by condition (H1) — feeds the dimension chart.
        dimension_ids = [str(criterion["criterion_id"]) for criterion in H1_RUBRIC]
        dim_scores: dict[tuple[str, str], list[float]] = defaultdict(list)
        for rating in ratings:
            if rating.hypothesis != Hypothesis.H1:
                continue
            code = packet_code.get(rating.evaluation_packet_db_id)
            rubric = rating.rubric_scores_json or {}
            if not code or not isinstance(rubric, dict):
                continue
            for criterion_id, value in rubric.items():
                if isinstance(value, (int, float)):
                    dim_scores[(str(criterion_id), code)].append(float(value))
        dimensions = {
            criterion_id: {
                code: _mean_score(dim_scores.get((criterion_id, code), [])) for code in h1_codes
            }
            for criterion_id in dimension_ids
        }

        # Adjacent pairwise effects C1-C0, C2-C1, … — feeds the pairwise plot.
        contrasts: list[JsonObject] = []
        for previous, current in zip(h1_codes, h1_codes[1:], strict=False):
            effect = contrast(cond_scores.get(current, []), cond_scores.get(previous, []))
            if effect:
                contrasts.append({"from": previous, "to": current, **effect})

        h1_n_ratings = sum(len(cond_scores.get(code, [])) for code in h1_codes)
        h1 = {
            "conditions": {code: with_ci(cond_scores.get(code, [])) for code in h1_codes},
            "dimensions": dimensions,
            "contrasts": contrasts,
            "kruskal_p": st.kruskal_p([cond_scores.get(code, []) for code in h1_codes]),
            "c0_vs_strongest": contrast(
                cond_scores.get(h1_codes[-1], []) if h1_codes else [],
                cond_scores.get("C0", []),
            ),
            "n_ratings": h1_n_ratings,
        }

        # Per-focal-learner P0->P1 pairs within this lesson — feeds the H2 paired plot.
        packet_focal = {packet.id: packet.experiment_focal_case_id for packet in packets}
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
                pairs.append({"label": focal, "p0": _mean_score(p0), "p1": _mean_score(p1)})

        h2_n_ratings = sum(len(cond_scores.get(code, [])) for code in h2_codes)
        h2 = {
            "conditions": {code: with_ci(cond_scores.get(code, [])) for code in h2_codes},
            "pairs": pairs,
            "p1_vs_p0": contrast(cond_scores.get("P1", []), cond_scores.get("P0", [])),
            "n_ratings": h2_n_ratings,
        }

        source_audit = await self._source_audit_descriptives(db, executions=executions)

        rater_ids = sorted({rating.rater_db_id for rating in ratings}, key=str)
        item_ids = sorted({rating.evaluation_packet_db_id for rating in ratings}, key=str)
        item_index = {pid: i for i, pid in enumerate(item_ids)}
        matrix: list[list[float | None]] = [[None] * len(item_ids) for _ in rater_ids]
        rater_index = {rid: i for i, rid in enumerate(rater_ids)}
        for rating in ratings:
            matrix[rater_index[rating.rater_db_id]][item_index[rating.evaluation_packet_db_id]] = (
                float(rating.overall_score)
            )
        inter_rater = {
            "krippendorff_alpha": st.krippendorff_alpha(matrix),
            "n_raters": len(rater_ids),
            "n_items": len(item_ids),
        }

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

        # C4 teacher-governance decision counts (descriptive evidence, separate
        # from the H1 score) — feeds the teacher-validation dashboard chart.
        gov_decisions = await self.experiment_repository.list_c4_governance_decisions(
            db, experiment_db_ids=[experiment.id]
        )
        gov_counts = {
            "accepted": 0,
            "regenerate": 0,
            "rejected": 0,
            "accepted_after_regeneration": 0,
        }
        for decision in gov_decisions:
            if decision.teacher_decision in gov_counts:
                gov_counts[decision.teacher_decision] += 1

        return ExperimentStatistics.model_validate(
            {
                "experiment_id": experiment_id,
                "synthetic": synthetic_basis,
                "h1": h1,
                "h2": h2,
                "source_audit": source_audit,
                "teacher_validation": {
                    "available": len(gov_decisions) > 0,
                    "approved": gov_counts["accepted"],
                    "regenerate": gov_counts["regenerate"],
                    "rejected": gov_counts["rejected"],
                    "approved_after_regeneration": gov_counts["accepted_after_regeneration"],
                    "note": (None if gov_decisions else "No C4 governance decisions recorded yet."),
                },
                "inter_rater": inter_rater,
                "notes": notes,
            }
        ).model_dump(mode="json")

    async def export_experiment_dataset(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> ExperimentDataset:
        """Flat rating rows for analysis (Final Evaluation Protocol §8 export schemas).

        Emits H1, H2, and source-audit rows. ``condition_code`` is present (researcher
        export); a ``synthetic`` flag lets the analyst exclude dry-run proxy ratings.
        """
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        packets: list[EvaluationPacket] = []
        run_code: dict[str, str] = {}
        for execution in executions:
            packets.extend(await self.experiment_repository.list_packets(db, execution.id))
            for run in await self.experiment_repository.list_condition_runs(db, execution.id):
                run_code[run.experiment_condition_run_id] = run.condition_code
        packet_by_id = {packet.id: packet for packet in packets}
        ratings = await self.repository.list_all_ratings_for_packets(
            db, evaluation_packet_db_ids=[packet.id for packet in packets]
        )

        h1_rows: list[H1RatingRow] = []
        h2_rows: list[H2RatingRow] = []
        for rating in ratings:
            packet = packet_by_id.get(rating.evaluation_packet_db_id)
            if packet is None:
                continue
            base = RatingRowBase(
                experiment_id=experiment_id,
                lesson_id=experiment_id,
                condition_code=run_code.get(packet.primary_condition_run_id),
                packet_id=packet.evaluation_packet_id,
                rater_id=str(rating.rater_db_id),
                synthetic=_is_synthetic(rating),
            )
            if rating.hypothesis == Hypothesis.H1:
                rubric = rating.rubric_scores_json or {}
                notes = rating.notes_json or {}
                major_issues = notes.get("major_issues")
                h1_rows.append(
                    H1RatingRow(
                        **base.model_dump(),
                        h1_composite=rating.overall_score,
                        major_issues=(
                            [str(flag) for flag in major_issues]
                            if isinstance(major_issues, list)
                            else []
                        ),
                        major_issue_other=_str_or_none(notes.get("major_issue_other")),
                        objective_curriculum_alignment=_int_or_none(
                            rubric.get("objective_curriculum_alignment")
                        ),
                        taught_lesson_alignment=_int_or_none(rubric.get("taught_lesson_alignment")),
                        scope_conceptual_correctness=_int_or_none(
                            rubric.get("scope_conceptual_correctness")
                        ),
                        clarity_usefulness=_int_or_none(rubric.get("clarity_usefulness")),
                        learner_state_suitability=_int_or_none(
                            rubric.get("learner_state_suitability")
                        ),
                        scaffolding_appropriateness=_int_or_none(
                            rubric.get("scaffolding_appropriateness")
                        ),
                        challenge_calibration=_int_or_none(rubric.get("challenge_calibration")),
                        misconception_support=_int_or_none(rubric.get("misconception_support")),
                    )
                )
            else:
                sections = rating.section_scores_json or {}
                for section_id, scores in sections.items():
                    section = as_object(scores) or {}
                    h2_rows.append(
                        H2RatingRow(
                            **base.model_dump(),
                            focal_learner_id=packet.experiment_focal_case_id,
                            section_id=section_id,
                            packet_score=rating.overall_score,
                            learner_state_suitability=_float_or_none(
                                section.get("learner_state_suitability")
                            ),
                            scaffolding_appropriateness=_float_or_none(
                                section.get("scaffolding_appropriateness")
                            ),
                            challenge_calibration=_float_or_none(
                                section.get("challenge_calibration")
                            ),
                            misconception_support=_float_or_none(
                                section.get("misconception_support")
                            ),
                            objective_preservation=_float_or_none(
                                section.get("objective_preservation")
                            ),
                            section_score=_float_or_none(section.get("section_score")),
                        )
                    )

        items = await self.repository.list_audit_items_for_executions(
            db, execution_db_ids=[execution.id for execution in executions]
        )
        item_by_id = {item.id: item for item in items}
        audit_ratings = await self.repository.list_audit_ratings_for_items(
            db, audit_item_db_ids=[item.id for item in items]
        )
        audit_rows: list[SourceAuditRow] = []
        for audit_rating in audit_ratings:
            item = item_by_id.get(audit_rating.audit_item_db_id)
            if item is None:
                continue
            audit_rows.append(
                SourceAuditRow(
                    audit_item_id=item.audit_item_id,
                    lesson_id=experiment_id,
                    condition_code=item.condition_code,
                    generated_excerpt=item.generated_excerpt,
                    source_ref=item.source_ref,
                    source_excerpt=item.source_excerpt,
                    rater_id=str(audit_rating.rater_db_id),
                    source_relevance=audit_rating.source_relevance,
                    support_sufficiency=audit_rating.support_sufficiency,
                    faithfulness=audit_rating.faithfulness,
                    scope_correctness=audit_rating.scope_correctness,
                    source_grounding_score=audit_rating.source_grounding_score,
                    synthetic=bool((audit_rating.notes_json or {}).get("synthetic")),
                )
            )

        return ExperimentDataset(
            experiment_id=experiment_id,
            h1_ratings=h1_rows,
            h2_ratings=h2_rows,
            source_audit=audit_rows,
        )

    async def _source_audit_descriptives(
        self,
        db: AsyncSession,
        *,
        executions: list[ExperimentExecution],
    ) -> JsonObject:
        """Pass/partial/fail counts per criterion + mean score over the audit ratings."""
        items = await self.repository.list_audit_items_for_executions(
            db, execution_db_ids=[execution.id for execution in executions]
        )
        ratings = await self.repository.list_audit_ratings_for_items(
            db, audit_item_db_ids=[item.id for item in items]
        )
        criteria = {
            criterion_id: {"fail": 0, "partial": 0, "pass": 0}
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
                "mean_score": _mean_score(scores),
                "criteria": criteria,
            }
        ).model_dump(mode="json")

    async def investigation_results_rollup(
        self,
        *,
        db: AsyncSession,
        investigation_id: str,
    ) -> JsonObject:
        """Roll up rater results across all experiments in an investigation's scope."""
        from app.domains.experiments.application.investigation_service import (
            InvestigationApplicationService,
        )

        investigations = InvestigationApplicationService(experiments=self.experiment_service)
        investigation = await investigations.get_investigation(
            db=db, investigation_id=investigation_id
        )
        detail = await investigations.build_detail(db=db, investigation=investigation)
        raw_lessons = detail.get("lessons", [])
        experiment_ids = [
            str(lesson["experiment_id"])
            for lesson in (raw_lessons if isinstance(raw_lessons, list) else [])
            if isinstance(lesson, dict) and lesson.get("experiment_id")
        ]

        per_experiment: list[JsonObject] = []
        packet_count = 0
        rated_packet_count = 0
        all_scores: list[float] = []
        rater_db_ids: set[object] = set()
        for experiment_id in experiment_ids:
            packets, all_ratings, _ = await self._experiment_packets_and_ratings(
                db, experiment_id
            )
            # Investigation rollups are reported results — expert ratings only.
            ratings = [r for r in all_ratings if not _is_synthetic(r)]
            scores = [rating.overall_score for rating in ratings]
            packet_count += len(packets)
            rated_packet_count += len({rating.evaluation_packet_db_id for rating in ratings})
            all_scores.extend(scores)
            rater_db_ids.update(rating.rater_db_id for rating in ratings)
            per_experiment.append(
                {
                    "experiment_id": experiment_id,
                    "packet_count": len(packets),
                    "rated_packet_count": len({r.evaluation_packet_db_id for r in ratings}),
                    "total_ratings": len(ratings),
                    "mean_overall": _mean_score(scores),
                }
            )

        return {
            "investigation_id": investigation_id,
            "experiment_count": len(experiment_ids),
            "packet_count": packet_count,
            "rated_packet_count": rated_packet_count,
            "total_ratings": len(all_scores),
            "distinct_raters": len(rater_db_ids),
            "mean_overall": _mean_score(all_scores),
            "per_experiment": as_json_array(per_experiment),
        }

    async def import_ratings(
        self, *, db: AsyncSession, rows: list[OfflineRatingRow]
    ) -> JsonObject:
        """Bulk-import offline rater ratings (research-manager action). Each row
        resolves its packet by code + rater by name and upserts the rating."""
        imported = 0
        updated = 0
        skipped = 0
        errors: list[str] = []
        for index, row in enumerate(rows):
            try:
                packet = await self.repository.get_packet_by_code(db, packet_code=row.packet_code)
                if packet is None:
                    skipped += 1
                    errors.append(f"row {index + 1}: unknown packet_code {row.packet_code}")
                    continue
                rater = await self.identify_rater(db=db, display_name=row.rater_name)
                notes: JsonObject = {"source": "offline_import"}
                if row.notes:
                    notes["notes"] = row.notes
                existing = await self.repository.get_rating(
                    db, evaluation_packet_db_id=packet.id, rater_db_id=rater.id
                )
                if existing is None:
                    await self.repository.save_rating(
                        db,
                        EvaluationRating(
                            rating_id=new_public_id(PublicIdPrefix.EVALUATION_RATING),
                            evaluation_packet_db_id=packet.id,
                            rater_db_id=rater.id,
                            hypothesis=packet.hypothesis,
                            overall_score=float(row.overall_score),
                            rubric_scores_json=dict(row.rubric_scores),
                            notes_json=notes,
                            created_at=utc_now(),
                            updated_at=utc_now(),
                            submitted_at=utc_now(),
                        ),
                    )
                    imported += 1
                else:
                    existing.overall_score = float(row.overall_score)
                    existing.rubric_scores_json = dict(row.rubric_scores)
                    existing.notes_json = notes
                    existing.updated_at = utc_now()
                    existing.submitted_at = utc_now()
                    await self.repository.save_rating(db, existing)
                    updated += 1
            except EvaluationApplicationError as error:
                skipped += 1
                errors.append(f"row {index + 1}: {error.detail}")
        return {
            "imported": imported,
            "updated": updated,
            "skipped": skipped,
            "errors": as_json_array(errors),
        }

    # --- Source-grounding audit (C2-C4) ---

    async def build_source_audit_items(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> JsonObject:
        """Materialise source-grounding audit items for an experiment's C2-C4 runs.

        Idempotent per execution: executions that already have items are skipped, so
        this is safe to call repeatedly (e.g. before a synthetic-audit dry run).
        """
        result = await db.execute(
            select(Experiment).where(Experiment.experiment_id == experiment_id)
        )
        experiment = result.scalars().first()
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")

        experiment_context = await self.experiment_service.get_experiment_context(
            db=db, experiment=experiment
        )
        session_plan = SessionPlanView.model_validate(
            as_object(experiment_context.plan_version.session_plan) or {}
        )
        ref_record = source_audit_builder.reference_record_map(list(session_plan.references))
        objective_text_by_id = {
            objective.lesson_objective_id: (
                objective.objective_text or objective.lesson_objective_id
            )
            for objective in session_plan.lesson_plan_objectives
            if objective.lesson_objective_id
        }
        scope_boundary = session_plan.subtopic or session_plan.topic
        lesson_id = getattr(experiment_context.plan_version, "version_id", None)

        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        created = 0
        dropped = 0
        skipped_executions = 0
        for execution in executions:
            existing = await self.repository.count_audit_items_for_execution(
                db, execution_db_id=execution.id
            )
            if existing > 0:
                skipped_executions += 1
                continue
            candidates: list[JsonObject] = []
            for run in await self.experiment_repository.list_condition_runs(db, execution.id):
                if (
                    run.condition_code not in source_audit_builder.AUDIT_CONDITIONS
                    or not run.artefact_id
                ):
                    continue
                artefact = await self.artefact_repository.get_artefact(db, run.artefact_id)
                if artefact is None:
                    continue
                manifest = as_object(artefact.manifest_json) or {}
                candidates.extend(
                    source_audit_builder.candidate_audit_items(
                        condition_code=run.condition_code,
                        condition_run_id=run.experiment_condition_run_id,
                        lesson_id=lesson_id,
                        manifest=manifest,
                        objective_text_by_id=objective_text_by_id,
                        scope_boundary=scope_boundary,
                    )
                )
            kept, dropped_here = source_audit_builder.sample_items(candidates)
            dropped += dropped_here
            items: list[EvaluationAuditItem] = []
            for candidate in kept:
                record_id = ref_record.get(str(candidate.get("source_ref") or "")) or None
                snippet = await self._textbook_snippet(db, record_id) if record_id else None
                items.append(
                    EvaluationAuditItem(
                        audit_item_id=new_public_id(PublicIdPrefix.EVALUATION_AUDIT_ITEM),
                        execution_db_id=execution.id,
                        condition_run_id=str(candidate["condition_run_id"]),
                        condition_code=str(candidate["condition_code"]),
                        lesson_id=lesson_id,
                        lesson_objective_id=cast(str | None, candidate.get("lesson_objective_id")),
                        objective_text=cast(str | None, candidate.get("objective_text")),
                        generated_excerpt=str(candidate["generated_excerpt"]),
                        source_ref=cast(str | None, candidate.get("source_ref")),
                        source_record_id=record_id,
                        source_excerpt=snippet,
                        scope_boundary=cast(str | None, candidate.get("scope_boundary")),
                        status="ready",
                        created_at=utc_now(),
                        updated_at=utc_now(),
                    )
                )
            await self.repository.save_audit_items(db, items)
            created += len(items)
        return {
            "created": created,
            "dropped": dropped,
            "skipped_executions": skipped_executions,
        }

    async def export_source_audit_pack(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
    ) -> tuple[bytes, str]:
        """Render the offline source-grounding audit pack PDF for an experiment."""
        result = await db.execute(
            select(Experiment).where(Experiment.experiment_id == experiment_id)
        )
        experiment = result.scalars().first()
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        executions = await self.experiment_repository.list_executions_for_experiment(
            db, experiment.id
        )
        items = await self.repository.list_audit_items_for_executions(
            db, execution_db_ids=[execution.id for execution in executions]
        )
        detail = {
            "textbook_name": CONFIG.textbook_name,
            "items": [
                {
                    "audit_item_id": item.audit_item_id,
                    "condition_code": item.condition_code,
                    "lesson_objective_id": item.lesson_objective_id,
                    "objective_text": item.objective_text,
                    "generated_excerpt": item.generated_excerpt,
                    "source_ref": item.source_ref,
                    "source_record_id": item.source_record_id,
                    "source_excerpt": item.source_excerpt,
                    "scope_boundary": item.scope_boundary,
                }
                for item in items
            ],
        }
        pdf_bytes = render_source_audit_pack_html_pdf(detail)
        return pdf_bytes, f"{experiment_id}-source-audit-pack.pdf"

    async def _textbook_snippet(self, db: AsyncSession, record_id: str) -> str | None:
        result = await db.execute(
            select(TextbookRecord).where(TextbookRecord.record_id == record_id)
        )
        record = result.scalars().first()
        if record is None:
            return None
        if record.content_text and record.content_text.strip():
            return record.content_text
        stitched = "\n\n".join(
            part for part in (record.prompt_text, record.answer_text) if part and part.strip()
        )
        return stitched or (record.retrieval_text or None)

    async def list_audit_queue(
        self,
        *,
        db: AsyncSession,
        rater_id: str,
    ) -> list[JsonObject]:
        rater = await self.repository.get_rater(db, rater_id=rater_id)
        items = await self.repository.list_audit_items(db)
        my_rating_item_ids: set = set()
        if rater is not None:
            ratings = await self.repository.list_audit_ratings_for_items(
                db, audit_item_db_ids=[item.id for item in items]
            )
            my_rating_item_ids = {
                rating.audit_item_db_id for rating in ratings if rating.rater_db_id == rater.id
            }
        return [
            {
                "audit_item_id": item.audit_item_id,
                "condition_code": item.condition_code,
                "lesson_objective_id": item.lesson_objective_id,
                "source_ref": item.source_ref,
                "status": item.status,
                "rated": item.id in my_rating_item_ids,
            }
            for item in items
        ]

    async def get_audit_item_detail(
        self,
        *,
        db: AsyncSession,
        audit_item_id: str,
        rater_id: str,
    ) -> JsonObject:
        item = await self.repository.get_audit_item(db, audit_item_id=audit_item_id)
        if item is None:
            raise EvaluationApplicationError(404, "audit_item_not_found")
        existing = await self._existing_audit_rating(db, item=item, rater_id=rater_id)
        return {
            "audit_item_id": item.audit_item_id,
            "condition_code": item.condition_code,
            "lesson_objective_id": item.lesson_objective_id,
            "objective_text": item.objective_text,
            "generated_excerpt": item.generated_excerpt,
            "source_ref": item.source_ref,
            "source_record_id": item.source_record_id,
            "source_excerpt": item.source_excerpt,
            "scope_boundary": item.scope_boundary,
            "criteria": as_json_array(SOURCE_AUDIT_CRITERIA),
            "existing_rating": self._audit_rating_payload(existing),
        }

    async def save_audit_rating(
        self,
        *,
        db: AsyncSession,
        audit_item_id: str,
        rater_id: str,
        scores: Mapping[str, object],
        notes: JsonObject | None = None,
    ) -> EvaluationAuditRating:
        item = await self.repository.get_audit_item(db, audit_item_id=audit_item_id)
        if item is None:
            raise EvaluationApplicationError(404, "audit_item_not_found")
        rater = await self.repository.get_rater(db, rater_id=rater_id)
        if rater is None:
            raise EvaluationApplicationError(404, "rater_not_found")
        validated = {
            criterion_id: self._bounded_int(
                scores.get(criterion_id),
                minimum=0,
                maximum=2,
                error_detail=f"audit_{criterion_id}_out_of_range",
            )
            for criterion_id in _SOURCE_AUDIT_CRITERION_IDS
        }
        composite = round(sum(validated.values()) / len(validated), 3)
        existing = await self.repository.get_audit_rating(
            db, audit_item_db_id=item.id, rater_db_id=rater.id
        )
        if existing is None:
            existing = EvaluationAuditRating(
                rating_id=new_public_id(PublicIdPrefix.EVALUATION_AUDIT_RATING),
                audit_item_db_id=item.id,
                rater_db_id=rater.id,
                created_at=utc_now(),
                **validated,
                source_grounding_score=composite,
                notes_json=notes,
                updated_at=utc_now(),
                submitted_at=utc_now(),
            )
        else:
            for criterion_id, value in validated.items():
                setattr(existing, criterion_id, value)
            existing.source_grounding_score = composite
            existing.notes_json = notes
            existing.updated_at = utc_now()
            existing.submitted_at = utc_now()
        return await self.repository.save_audit_rating(db, existing)

    async def _existing_audit_rating(
        self,
        db: AsyncSession,
        *,
        item: EvaluationAuditItem,
        rater_id: str,
    ) -> EvaluationAuditRating | None:
        rater = await self.repository.get_rater(db, rater_id=rater_id)
        if rater is None:
            return None
        return await self.repository.get_audit_rating(
            db, audit_item_db_id=item.id, rater_db_id=rater.id
        )

    def _audit_rating_payload(self, rating: EvaluationAuditRating | None) -> JsonObject | None:
        if rating is None:
            return None
        return {
            "rating_id": rating.rating_id,
            "source_relevance": rating.source_relevance,
            "support_sufficiency": rating.support_sufficiency,
            "faithfulness": rating.faithfulness,
            "scope_correctness": rating.scope_correctness,
            "source_grounding_score": rating.source_grounding_score,
            "submitted_at": rating.submitted_at.isoformat() if rating.submitted_at else None,
        }

    async def _load_packet_runtime(
        self,
        *,
        db: AsyncSession,
        packet: EvaluationPacket,
    ) -> PacketRuntimeContext:
        execution = await self.experiment_repository.get_execution_by_db_id(
            db,
            packet.execution_db_id,
        )
        if execution is None:
            raise EvaluationApplicationError(404, "execution_not_found")
        experiment = await self.experiment_repository.get_experiment_by_db_id(
            db,
            execution.experiment_db_id,
        )
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")
        experiment_context = await self.experiment_service.get_experiment_context(
            db=db,
            experiment=experiment,
        )
        session_plan_payload = (
            as_object(experiment_context.plan_version.session_plan) or {}
        )
        session_plan = SessionPlanView.model_validate(session_plan_payload)
        condition_runs = await self.experiment_repository.list_condition_runs(db, execution.id)
        focal_cases = await self.experiment_repository.list_focal_cases(db, execution.id)
        return PacketRuntimeContext(
            execution=execution,
            experiment_context=experiment_context,
            session_plan=session_plan,
            condition_runs=condition_runs,
            run_by_id={
                run.experiment_condition_run_id: run
                for run in condition_runs
                if run.experiment_condition_run_id
            },
            focal_case_by_id={
                focal_case.experiment_focal_case_id: focal_case
                for focal_case in focal_cases
                if focal_case.experiment_focal_case_id
            },
        )

    async def _packet_is_rater_ready(
        self,
        *,
        db: AsyncSession,
        packet: EvaluationPacket,
    ) -> bool:
        try:
            runtime = await self._load_packet_runtime(db=db, packet=packet)
            primary_run = self._primary_run_or_error(runtime=runtime, packet=packet)
            await self._artefact_for_run(db=db, run=primary_run)
            if packet.hypothesis == Hypothesis.H2.value:
                focal_case = runtime.focal_case_by_id.get(packet.experiment_focal_case_id or "")
                if focal_case is None:
                    return False
                base_run = self._h2_base_run_or_error(runtime=runtime, packet=packet)
                base_artefact = await self._artefact_for_run(db=db, run=base_run)
                base_manifest = self._review_pack_or_error(base_artefact)
                candidate_artefact = await self._artefact_for_run(db=db, run=primary_run)
                candidate_manifest = self._review_pack_or_error(candidate_artefact)
                await self._h2_section_payloads(
                    db=db,
                    runtime=runtime,
                    base_artefact=base_artefact,
                    base_manifest=base_manifest,
                    candidate_artefact=candidate_artefact,
                    candidate_manifest=candidate_manifest,
                )
            return True
        except EvaluationApplicationError:
            return False

    async def _build_h1_packet_detail(
        self,
        *,
        db: AsyncSession,
        packet: EvaluationPacket,
        runtime: PacketRuntimeContext,
        rating: EvaluationRating | None,
        rater_id: str,
    ) -> dict[str, object]:
        primary_run = self._primary_run_or_error(runtime=runtime, packet=packet)
        candidate_artefact = await self._artefact_for_run(db=db, run=primary_run)
        candidate_manifest = self._review_pack_or_error(candidate_artefact)
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis.H1,
            "status": packet.status,
            "lesson_title": runtime.experiment_context.lesson_title,
            "lesson_subtitle": runtime.experiment_context.lesson_subtitle,
            "objectives": self._objectives_payload(runtime.session_plan),
            "reference_sheet": self._reference_sheet_payload(
                runtime.session_plan,
                pack_manifest=candidate_manifest,
            ),
            "candidate_pack": self._review_pack_payload(
                artefact=candidate_artefact,
                manifest=candidate_manifest,
            ),
            "rubric": _rubric_for_display(H1_RUBRIC),
            "major_issue_flags": [
                {"key": key, "label": label, "description": gloss}
                for key, label, gloss in H1_MAJOR_ISSUE_FLAGS
            ],
            "existing_rating": self._rating_payload(rating, rater_id=rater_id, packet=packet),
        }

    async def _build_h2_packet_detail(
        self,
        *,
        db: AsyncSession,
        packet: EvaluationPacket,
        runtime: PacketRuntimeContext,
        rating: EvaluationRating | None,
        rater_id: str,
    ) -> dict[str, object]:
        primary_run = self._primary_run_or_error(runtime=runtime, packet=packet)
        candidate_artefact = await self._artefact_for_run(db=db, run=primary_run)
        candidate_manifest = self._review_pack_or_error(candidate_artefact)

        focal_case = runtime.focal_case_by_id.get(packet.experiment_focal_case_id or "")
        if focal_case is None:
            raise EvaluationApplicationError(404, "focal_case_not_found")

        base_run = self._h2_base_run_or_error(runtime=runtime, packet=packet)
        base_artefact = await self._artefact_for_run(db=db, run=base_run)
        base_manifest = self._review_pack_or_error(base_artefact)

        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis.H2,
            "status": packet.status,
            "lesson_title": runtime.experiment_context.lesson_title,
            "lesson_subtitle": runtime.experiment_context.lesson_subtitle,
            "objectives": self._objectives_payload(runtime.session_plan),
            "base_pack": self._review_pack_payload(
                artefact=base_artefact,
                manifest=base_manifest,
            ),
            "focal_learner": self._learner_state_card_payload(
                focal_case=focal_case,
                session_plan=runtime.session_plan,
            ),
            "candidate_pack": self._review_pack_payload(
                artefact=candidate_artefact,
                manifest=candidate_manifest,
            ),
            "sections": await self._h2_section_payloads(
                db=db,
                runtime=runtime,
                base_artefact=base_artefact,
                base_manifest=base_manifest,
                candidate_artefact=candidate_artefact,
                candidate_manifest=candidate_manifest,
            ),
            "rubric": _rubric_for_display(H2_RUBRIC),
            "existing_rating": self._rating_payload(rating, rater_id=rater_id, packet=packet),
        }

    async def _h2_section_payloads(
        self,
        *,
        db: AsyncSession,
        runtime: PacketRuntimeContext,
        base_artefact: Artefact,
        base_manifest: PostClassReviewPack,
        candidate_artefact: Artefact,
        candidate_manifest: PostClassReviewPack,
    ) -> list[dict[str, object]]:
        candidate_plan_steps = await self._plan_steps_by_step_id(db=db, artefact=candidate_artefact)
        base_plan_steps = await self._plan_steps_by_step_id(db=db, artefact=base_artefact)
        objective_text_by_id = self._objective_text_by_id(runtime.session_plan)
        candidate_steps_by_id = {step.step_id: step for step in candidate_manifest.steps}

        # Evaluation Protocol §4: build the rater packet from the BASE-pack sections,
        # not the candidate, so a personalised section the candidate drops is visible
        # and penalised under objective preservation. Iterate base sections, pair each
        # with the candidate section sharing its step_id (stable across P0/P1), and set
        # candidate_missing when the personalised pack has no matching section. The
        # manifest is self-describing — each step carries its own lesson_objective_id —
        # so resolve the objective from the step, falling back to a plan step if present.
        sections: list[dict[str, object]] = []
        for base_step in base_manifest.steps:
            plan_step = base_plan_steps.get(base_step.step_id) or candidate_plan_steps.get(
                base_step.step_id
            )
            lesson_objective_id = base_step.lesson_objective_id or (
                _text_or_none(plan_step.get("lesson_objective_id")) if plan_step else None
            )
            if lesson_objective_id is None:
                continue
            candidate_step = candidate_steps_by_id.get(base_step.step_id)
            sections.append(
                {
                    "section_id": base_step.step_id,
                    "step_id": base_step.step_id,
                    "title": base_step.title,
                    "step_kind": base_step.step_kind,
                    "instructional_type": base_step.instructional_type,
                    "lesson_objective_id": lesson_objective_id,
                    "objective_text": objective_text_by_id.get(lesson_objective_id),
                    "base_step": cast(
                        JsonObject,
                        base_step.model_dump(mode="json", exclude_none=True),
                    ),
                    "candidate_step": (
                        cast(JsonObject, candidate_step.model_dump(mode="json", exclude_none=True))
                        if candidate_step is not None
                        else None
                    ),
                    "candidate_missing": candidate_step is None,
                }
            )
        if not sections:
            raise EvaluationApplicationError(409, "h2_packet_sections_missing")
        return sections

    async def _validate_h2_scores(
        self,
        *,
        db: AsyncSession,
        packet: EvaluationPacket,
        runtime: PacketRuntimeContext,
        section_scores: list[dict[str, object]] | None,
        diagnostic_scores: JsonObject | None,
    ) -> tuple[dict[str, float | None], JsonObject, JsonObject, float]:
        if not section_scores:
            raise EvaluationApplicationError(422, "h2_section_scores_required")

        primary_run = self._primary_run_or_error(runtime=runtime, packet=packet)
        candidate_artefact = await self._artefact_for_run(db=db, run=primary_run)
        candidate_manifest = self._review_pack_or_error(candidate_artefact)
        base_run = self._h2_base_run_or_error(runtime=runtime, packet=packet)
        base_artefact = await self._artefact_for_run(db=db, run=base_run)
        base_manifest = self._review_pack_or_error(base_artefact)
        sections = await self._h2_section_payloads(
            db=db,
            runtime=runtime,
            base_artefact=base_artefact,
            base_manifest=base_manifest,
            candidate_artefact=candidate_artefact,
            candidate_manifest=candidate_manifest,
        )
        valid_section_ids = {cast(str, section["section_id"]) for section in sections}

        submitted_scores: dict[str, JsonObject] = {}
        dimension_values: dict[str, list[float]] = {
            cast(str, criterion["criterion_id"]): [] for criterion in H2_RUBRIC
        }
        section_means: list[float] = []
        for raw_section_score in section_scores:
            section_id = _text_or_none(raw_section_score.get("section_id"))
            if section_id is None:
                raise EvaluationApplicationError(422, "h2_section_id_required")
            if section_id in submitted_scores:
                raise EvaluationApplicationError(422, "h2_section_duplicate")
            if section_id not in valid_section_ids:
                raise EvaluationApplicationError(422, "h2_section_unknown")

            learner_state_suitability = self._bounded_int(
                raw_section_score.get("learner_state_suitability"),
                minimum=1,
                maximum=5,
                error_detail="h2_learner_state_out_of_range",
            )
            scaffolding = self._bounded_int(
                raw_section_score.get("scaffolding_appropriateness"),
                minimum=1,
                maximum=5,
                error_detail="h2_scaffolding_out_of_range",
            )
            challenge_calibration = self._bounded_int(
                raw_section_score.get("challenge_calibration"),
                minimum=1,
                maximum=5,
                error_detail="h2_challenge_out_of_range",
            )
            objective_preservation = self._bounded_int(
                raw_section_score.get("objective_preservation"),
                minimum=1,
                maximum=5,
                error_detail="h2_objective_preservation_out_of_range",
            )
            misconception_raw = raw_section_score.get("misconception_support")
            misconception = None
            if misconception_raw is not None:
                misconception = self._bounded_int(
                    misconception_raw,
                    minimum=1,
                    maximum=5,
                    error_detail="h2_misconception_out_of_range",
                )

            applicable_scores = [
                float(learner_state_suitability),
                float(scaffolding),
                float(challenge_calibration),
                float(objective_preservation),
            ]
            if misconception is not None:
                applicable_scores.append(float(misconception))
                dimension_values["misconception_support"].append(float(misconception))
            section_score = _mean(applicable_scores)
            section_means.append(section_score)

            dimension_values["learner_state_suitability"].append(
                float(learner_state_suitability)
            )
            dimension_values["scaffolding_appropriateness"].append(float(scaffolding))
            dimension_values["challenge_calibration"].append(float(challenge_calibration))
            dimension_values["objective_preservation"].append(float(objective_preservation))

            submitted_scores[section_id] = {
                "learner_state_suitability": learner_state_suitability,
                "scaffolding_appropriateness": scaffolding,
                "challenge_calibration": challenge_calibration,
                "misconception_support": misconception,
                "objective_preservation": objective_preservation,
                "section_score": section_score,
            }

        if set(submitted_scores) != valid_section_ids:
            raise EvaluationApplicationError(422, "h2_section_score_incomplete")

        rubric_scores = {
            criterion_id: (_mean(values) if values else None)
            for criterion_id, values in dimension_values.items()
        }
        overall_score = _mean(section_means)
        return (
            rubric_scores,
            cast(JsonObject, submitted_scores),
            {},
            overall_score,
        )

    def _validate_h1_rubric_scores(
        self,
        rubric_scores: Mapping[str, int | float],
    ) -> dict[str, float]:
        expected_ids = {criterion["criterion_id"] for criterion in H1_RUBRIC}
        if set(rubric_scores) != expected_ids:
            raise EvaluationApplicationError(422, "h1_rubric_dimensions_incomplete")

        normalized: dict[str, float] = {}
        for criterion in H1_RUBRIC:
            criterion_id = cast(str, criterion["criterion_id"])
            normalized[criterion_id] = float(
                self._bounded_int(
                    rubric_scores.get(criterion_id),
                    minimum=1,
                    maximum=5,
                    error_detail="h1_rubric_score_out_of_range",
                )
            )
        return normalized

    async def _plan_steps_by_step_id(
        self,
        *,
        db: AsyncSession,
        artefact: Artefact,
    ) -> dict[str, JsonObject]:
        if not artefact.source_artefact_plan_id:
            return {}
        plan = await self.artefact_repository.get_plan(
            db,
            artefact.source_artefact_plan_id,
        )
        if plan is None:
            return {}
        payload = as_object(plan.plan_json) or {}
        steps = _json_object_list(payload.get("steps"))
        indexed_steps: dict[str, JsonObject] = {}
        for raw_step in steps:
            step_id = _text_or_none(raw_step.get("step_id"))
            if step_id is None:
                continue
            indexed_steps[step_id] = raw_step
        return indexed_steps

    def _learner_state_card_payload(
        self,
        *,
        focal_case: ExperimentFocalCase,
        session_plan: SessionPlanView,
    ) -> dict[str, object]:
        snapshot = as_object(focal_case.learner_state_snapshot_json) or {}
        preferences = as_object(snapshot.get("preferences"))
        curriculum_profile = as_object(snapshot.get("curriculum_profile"))
        mastered_step_ids = _string_list(snapshot.get("mastered_step_ids"))
        step_index = {
            step.step_id: step
            for step in session_plan.steps
            if step.step_id
        }
        objective_text_by_id = self._objective_text_by_id(session_plan)
        mastered_sections: list[JsonObject] = []
        for mastered_step_id in mastered_step_ids:
            step = step_index.get(mastered_step_id)
            if step is None:
                mastered_sections.append({"step_id": mastered_step_id})
                continue
            mastered_sections.append(
                {
                    "step_id": step.step_id,
                    "title": step.title,
                    "lesson_objective_id": step.lesson_objective_id,
                    "objective_text": (
                        objective_text_by_id.get(step.lesson_objective_id or "")
                        if step.lesson_objective_id
                        else None
                    ),
                }
            )
        return {
            "focal_case_type": FocalCaseType(focal_case.focal_case_type),
            "curriculum_profile": curriculum_profile,
            "preferences": preferences,
            "mastered_sections": mastered_sections,
            "objective_states": self._objective_states_payload(
                snapshot=snapshot,
                objective_text_by_id=objective_text_by_id,
            ),
            "selection_metadata": focal_case.selection_metadata_json,
        }

    def _objective_states_payload(
        self,
        *,
        snapshot: JsonObject,
        objective_text_by_id: dict[str, str],
    ) -> list[JsonObject]:
        """Per-objective learner state for the H2 learner-state card (Protocol §4).

        Reads the ``objective_states`` recorded on the focal case's learner-state
        snapshot (a ``LearnerState.model_dump``); one row per lesson objective with
        the assigned band (remediate/reinforce/extend), confidence, perceived
        difficulty, and any recorded misconception + evidence. The objective text is
        resolved from the session plan so the card reads without an objective lookup.
        """
        rows: list[JsonObject] = []
        for raw_state in _json_object_list(snapshot.get("objective_states")):
            lesson_objective_id = _text_or_none(raw_state.get("lesson_objective_id"))
            if lesson_objective_id is None:
                continue
            rows.append(
                {
                    "lesson_objective_id": lesson_objective_id,
                    "objective_text": objective_text_by_id.get(lesson_objective_id),
                    "band": _text_or_none(raw_state.get("band")),
                    "mastery_score": raw_state.get("mastery_score"),
                    "confidence": _text_or_none(raw_state.get("confidence")),
                    "perceived_difficulty": _text_or_none(
                        raw_state.get("perceived_difficulty")
                    ),
                    "misconception_code": _text_or_none(raw_state.get("misconception_code")),
                    "misconception_description": _text_or_none(
                        raw_state.get("misconception_description")
                    ),
                    "evidence_refs": as_json_array(_string_list(raw_state.get("evidence_refs"))),
                }
            )
        return rows

    def _objective_text_by_id(self, session_plan: SessionPlanView) -> dict[str, str]:
        texts: dict[str, str] = {}
        for objective in session_plan.lesson_plan_objectives:
            if not objective.lesson_objective_id:
                continue
            texts[objective.lesson_objective_id] = (
                objective.objective_text or objective.lesson_objective_id
            )
        return texts

    def _objectives_payload(self, session_plan: SessionPlanView) -> list[dict[str, str | None]]:
        return [
            {
                "lesson_objective_id": objective.lesson_objective_id,
                "objective_text": objective.objective_text or objective.lesson_objective_id,
            }
            for objective in session_plan.lesson_plan_objectives
            if objective.lesson_objective_id
        ]

    def _reference_sheet_payload(
        self,
        session_plan: SessionPlanView,
        *,
        pack_manifest: PostClassReviewPack | None,
    ) -> dict[str, object]:
        curriculum_objectives = [
            text
            for raw in session_plan.curriculum_objectives
            if (text := _first_text(raw, ("objective_text", "text", "description", "title")))
            is not None
        ]
        manifest_curriculum_objectives = [
            text
            for raw in pack_manifest.curriculum_objectives
            if (text := _first_text(raw, ("objective_text", "text", "description", "title")))
            is not None
        ] if pack_manifest else []
        return {
            "subject": session_plan.subject or (pack_manifest.subject if pack_manifest else None),
            "grade": session_plan.grade or (pack_manifest.grade if pack_manifest else None),
            "term": session_plan.term or (pack_manifest.term if pack_manifest else None),
            "week": session_plan.week or (pack_manifest.week if pack_manifest else None),
            "topic": session_plan.topic or (pack_manifest.topic if pack_manifest else None),
            "subtopic": (
                session_plan.subtopic
                or (pack_manifest.subtopic if pack_manifest else None)
            ),
            "theme": session_plan.theme or (pack_manifest.theme if pack_manifest else None),
            "curriculum_objectives": curriculum_objectives or manifest_curriculum_objectives,
            "instructional_materials": (
                list(session_plan.instructional_materials)
                or (list(pack_manifest.instructional_materials) if pack_manifest else [])
            ),
            # Textbook references are NOT shown to H1/H2 raters (Final Evaluation
            # Protocol §6/§9). Source faithfulness is checked in the separate
            # source-grounding audit, which reads references from the condition run.
        }

    def _review_pack_payload(
        self,
        *,
        artefact: Artefact,
        manifest: PostClassReviewPack,
    ) -> dict[str, object]:
        return {
            "scope": artefact.scope,
            "manifest": self._review_pack_manifest_payload(manifest),
        }

    def _review_pack_manifest_payload(
        self,
        manifest: PostClassReviewPack,
    ) -> JsonObject:
        return {
            "subject": manifest.subject,
            "track": manifest.track,
            "grade": manifest.grade,
            "term": manifest.term,
            "week": manifest.week,
            "topic": manifest.topic,
            "subtopic": manifest.subtopic,
            "theme": manifest.theme,
            "misconceptions": list(manifest.misconceptions),
            "steps": [
                cast(JsonObject, step.model_dump(mode="json", exclude_none=True))
                for step in manifest.steps
            ],
            "instructional_materials": list(manifest.instructional_materials),
            "references": list(manifest.references),
        }

    def _review_pack_or_error(self, artefact: Artefact) -> PostClassReviewPack:
        try:
            return PostClassReviewPack.model_validate(artefact.manifest_json)
        except ValidationError as error:
            raise EvaluationApplicationError(409, "review_pack_manifest_invalid") from error

    async def _artefact_for_run(
        self,
        *,
        db: AsyncSession,
        run: ExperimentConditionRun,
    ) -> Artefact:
        if not run.artefact_id:
            raise EvaluationApplicationError(409, "packet_artefact_not_ready")
        artefact = await self.artefact_repository.get_artefact(db, run.artefact_id)
        if artefact is None:
            raise EvaluationApplicationError(404, "packet_artefact_not_found")
        return artefact

    def _primary_run_or_error(
        self,
        *,
        runtime: PacketRuntimeContext,
        packet: EvaluationPacket,
    ) -> ExperimentConditionRun:
        run = runtime.run_by_id.get(packet.primary_condition_run_id)
        if run is None:
            raise EvaluationApplicationError(404, "packet_primary_run_not_found")
        return run

    def _h2_base_run_or_error(
        self,
        *,
        runtime: PacketRuntimeContext,
        packet: EvaluationPacket,
    ) -> ExperimentConditionRun:
        for condition_run_id in packet.condition_run_ids_json or []:
            run = runtime.run_by_id.get(condition_run_id)
            if run is None:
                continue
            if run.condition_code == "P0":
                return run
        primary_run = self._primary_run_or_error(runtime=runtime, packet=packet)
        if primary_run.condition_code == "P0":
            return primary_run
        raise EvaluationApplicationError(404, "packet_base_run_not_found")

    async def _rater_or_error(
        self,
        *,
        db: AsyncSession,
        rater_id: str,
    ) -> EvaluationRater:
        rater = await self.repository.get_rater(db=db, rater_id=rater_id)
        if rater is None:
            raise EvaluationApplicationError(404, "rater_not_found")
        return rater

    async def _packet_or_error(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
    ) -> EvaluationPacket:
        packet = await self.repository.get_packet(
            db,
            evaluation_packet_id=evaluation_packet_id,
        )
        if packet is None:
            raise EvaluationApplicationError(404, "evaluation_packet_not_found")
        return packet

    def _packet_sort_key(self, *, packet_code: str, rater_id: str) -> str:
        return hashlib.sha256(f"{rater_id}:{packet_code}".encode()).hexdigest()

    def _queue_item_payload(
        self,
        *,
        packet: EvaluationPacket,
        rating: EvaluationRating | None,
        rater_id: str,
    ) -> dict[str, object]:
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis(packet.hypothesis),
            "status": packet.status,
            "created_at": packet.created_at,
            "rating": self._rating_payload(
                rating,
                rater_id=rater_id,
                packet=packet,
            ),
        }

    def _rating_payload(
        self,
        rating: EvaluationRating | None,
        *,
        rater_id: str | None,
        packet: EvaluationPacket,
    ) -> dict[str, object] | None:
        if rating is None:
            return None
        return {
            "rating_id": rating.rating_id,
            "evaluation_packet_id": packet.evaluation_packet_id,
            "rater_id": rater_id or "",
            "hypothesis": Hypothesis(rating.hypothesis),
            "overall_score": rating.overall_score,
            "rubric_scores": dict(rating.rubric_scores_json or {}),
            "section_scores": rating.section_scores_json,
            "diagnostic_scores": rating.diagnostic_scores_json,
            "notes": rating.notes_json,
            "created_at": rating.created_at,
            "updated_at": rating.updated_at,
            "submitted_at": rating.submitted_at,
        }

    def _bounded_int(
        self,
        value: object,
        *,
        minimum: int,
        maximum: int,
        error_detail: str,
    ) -> int:
        if not isinstance(value, int) or value < minimum or value > maximum:
            raise EvaluationApplicationError(422, error_detail)
        return value
