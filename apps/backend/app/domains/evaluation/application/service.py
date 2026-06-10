"""Rater workflow + packet-detail DTO + interactive ``save_rating``.

The evaluation domain's interactive surface for an expert rater: identify the
rater, list ready-for-rating packets, render one packet's detail (H1 rubric
view or H2 paired sections view), persist a rating after validation, and the
small queue + summary reads. Bulk offline import lives in
``rating_import_service`` and the score-validation + sections-shape + not-found
policies live in ``rating_validation``.
"""

from __future__ import annotations

import hashlib
from collections import Counter
from collections.abc import Mapping
from typing import cast

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.evaluation.api.schemas import (
    H1PacketRatingSaveRequest,
    H2PacketRatingSaveRequest,
    H2SectionRatingSaveRequest,
)
from app.domains.evaluation.application.assignment_scope import AssignmentScope
from app.domains.evaluation.application.constants import H1_RUBRIC, H2_RUBRIC
from app.domains.evaluation.application.errors import EvaluationApplicationError

# WeasyPrint is the active renderer for the expert rater packs (HTML/CSS -> PDF):
# it renders reading-note / excerpt markdown natively and carries full Unicode, so
# no ``■`` missing-glyph boxes. The reportlab modules (``audit_pack_pdf``,
# ``h1_worksheet_pdf``) are kept in place as a fallback; ``H1_MAJOR_ISSUE_FLAGS``
# still lives in (and is imported from) ``h1_worksheet_pdf`` as its source of truth.
from app.domains.evaluation.application.h1_worksheet_pdf import H1_MAJOR_ISSUE_FLAGS
from app.domains.evaluation.application.packet_payloads import PacketDetailPayloads
from app.domains.evaluation.application.packet_runtime import (
    PacketRuntime,
    PacketRuntimeContext,
)
from app.domains.evaluation.application.ports import EvaluationRepositoryPort
from app.domains.evaluation.application.rating_validation import (
    RatingValidationService,
    mean_score,
)
from app.domains.evaluation.application.worksheet_html.h2_renderer import (
    render_h2_worksheet_html_pdf,
)
from app.domains.evaluation.application.worksheet_html.renderer import (
    render_h1_worksheet_html_pdf,
)
from app.domains.evaluation.infrastructure.models import (
    EvaluationPacket,
    EvaluationRater,
    EvaluationRating,
)
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.experiment_enums import Hypothesis
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now


# Rater rubrics per the Final Evaluation Protocol (§6). H1 = 4 pack-level dimensions;
# H2 = 5 section-level dimensions. All scored 1-5. Textbook factual fidelity / source
# support are deliberately NOT H1 dimensions — they are checked in the separate
# source-grounding audit. There is no separate H2 clarity diagnostic.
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


class EvaluationApplicationService:
    """Own the interactive rater workflow + packet detail DTO + ``save_rating``."""

    def __init__(
        self,
        repository: EvaluationRepositoryPort | None = None,
        experiment_repository: ExperimentRepositoryPort | None = None,
        experiment_context_service: ExperimentContextApplicationService | None = None,
        artefact_repository: ArtefactRepository | None = None,
    ) -> None:
        self.repository = repository or EvaluationRepository()
        self.experiment_repository = experiment_repository or ExperimentRepository()
        self.experiment_context_service = (
            experiment_context_service or ExperimentContextApplicationService()
        )
        self.artefact_repository = artefact_repository or ArtefactRepository()
        self.payloads = PacketDetailPayloads()
        self.runtime = PacketRuntime(
            self.repository, self.experiment_repository, self.experiment_context_service
        )
        self.validation = RatingValidationService(self.artefact_repository)
        self.assignment_scope = AssignmentScope(self.repository, self.experiment_repository)

    async def identify_rater(
        self,
        *,
        db: AsyncSession,
        display_name: str,
    ) -> EvaluationRater:
        """Find-or-create the rater by display name (422 if the name is too short)."""
        normalized_name = display_name.strip()
        if len(normalized_name) < 2:
            raise EvaluationApplicationError(422, "rater_name_too_short")
        existing = await self.repository.get_rater_by_name(db, display_name=normalized_name)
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
        """List this rater's *assigned* ready packets for one hypothesis, sorted per rater.

        The queue is scoped to ``rater_assignments``: a rater sees only the packets
        whose scope (H1 = lesson period, H2 = focal case) is assigned to them, so an
        unassigned rater gets an empty queue rather than the open pool.
        """
        rater = await self.runtime.rater_or_error(db=db, rater_id=rater_id)
        packets = await self.repository.list_packets(db, hypothesis=hypothesis.value)
        assigned_packets = await self.assignment_scope.filter_assigned_packets(
            db=db, packets=packets, hypothesis=hypothesis, rater_db_id=rater.id
        )
        ready_packets: list[EvaluationPacket] = []
        for packet in assigned_packets:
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
        """Render one packet's detail DTO for the rater (per-hypothesis shape)."""
        rater = await self.runtime.rater_or_error(db=db, rater_id=rater_id)
        packet = await self.runtime.packet_or_error(
            db=db, evaluation_packet_id=evaluation_packet_id
        )
        if packet.hypothesis != hypothesis.value:
            raise EvaluationApplicationError(409, "packet_hypothesis_mismatch")
        runtime = await self.runtime.load_packet_runtime(db=db, packet=packet)
        rating = await self.repository.get_rating(
            db, evaluation_packet_db_id=packet.id, rater_db_id=rater.id
        )
        builder = self._DETAIL_BUILDER_BY_HYPOTHESIS[hypothesis]
        return await builder(
            self, db=db, packet=packet, runtime=runtime, rating=rating, rater_id=rater.rater_id
        )

    async def export_h1_packet_worksheet(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
        rater_id: str,
    ) -> tuple[bytes, str]:
        """Render the H1 packet detail to a downloadable worksheet PDF."""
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
        """Render the H2 packet detail to a downloadable worksheet PDF."""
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
        base_section_scores: list[dict[str, object]] | None = None,
    ) -> dict[str, object]:
        """Validate the submitted scores (via the validator) and persist the rating."""
        rater = await self.runtime.rater_or_error(db=db, rater_id=rater_id)
        packet = await self.runtime.packet_or_error(
            db=db, evaluation_packet_id=evaluation_packet_id
        )
        if packet.hypothesis != hypothesis.value:
            raise EvaluationApplicationError(409, "packet_hypothesis_mismatch")
        # Defense in depth: the queue already hides unassigned packets, but a
        # rater must not be able to score a packet they were never assigned by
        # POSTing its id directly.
        if not await self.assignment_scope.is_packet_assigned(
            db=db, packet=packet, hypothesis=hypothesis, rater_db_id=rater.id
        ):
            raise EvaluationApplicationError(403, "rater_not_assigned_to_packet")

        if hypothesis == Hypothesis.H1:
            h1_rubric = self.validation.validate_h1_rubric_scores(rubric_scores)
            overall_score = mean_score(list(h1_rubric.values()))
            normalized_rubric_scores: dict[str, float | None] = cast(
                "dict[str, float | None]", h1_rubric
            )
            normalized_section_scores: JsonObject | None = None
            normalized_diagnostic_scores: JsonObject | None = None
        else:
            runtime = await self.runtime.load_packet_runtime(db=db, packet=packet)
            (
                normalized_rubric_scores,
                normalized_section_scores,
                normalized_diagnostic_scores,
                overall_score,
            ) = await self.validation.validate_h2_scores(
                db=db,
                packet=packet,
                runtime=runtime,
                section_scores=section_scores,
                base_section_scores=base_section_scores,
                diagnostic_scores=diagnostic_scores,
            )

        rating = await self.repository.get_rating(
            db, evaluation_packet_db_id=packet.id, rater_db_id=rater.id
        )
        if rating is None:
            rating = EvaluationRating(
                rating_id=new_public_id(PublicIdPrefix.EVALUATION_RATING),
                evaluation_packet_db_id=packet.id,
                rater_db_id=rater.id,
                hypothesis=hypothesis.value,
                overall_score=overall_score,
                rubric_scores=normalized_rubric_scores,
                section_scores=normalized_section_scores,
                diagnostic_scores=normalized_diagnostic_scores,
                notes=notes,
                created_at=utc_now(),
                updated_at=utc_now(),
                submitted_at=utc_now(),
            )
        else:
            rating.hypothesis = hypothesis.value
            rating.overall_score = overall_score
            rating.rubric_scores = normalized_rubric_scores
            rating.section_scores = normalized_section_scores
            rating.diagnostic_scores = normalized_diagnostic_scores
            rating.notes = notes
            rating.updated_at = utc_now()
            rating.submitted_at = utc_now()
        persisted = await self.repository.save_rating(db, rating)
        payload = self._rating_payload(persisted, rater_id=rater.rater_id, packet=packet)
        if payload is None:
            raise EvaluationApplicationError(500, "rating_payload_missing")
        return payload

    async def save_h1_rating(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
        rater_id: str,
        payload: H1PacketRatingSaveRequest,
    ) -> dict[str, object]:
        """Save an H1 packet rating from the typed request — owns the H1 payload contract."""
        return await self.save_rating(
            db=db,
            hypothesis=Hypothesis.H1,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
            rubric_scores=payload.rubric_scores,
            section_scores=None,
            diagnostic_scores=None,
            notes=payload.notes,
        )

    async def save_h2_rating(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
        rater_id: str,
        payload: H2PacketRatingSaveRequest,
    ) -> dict[str, object]:
        """Save an H2 packet rating: candidate (P1) scores, and optional base (P0)."""

        def _rows(scores: list[H2SectionRatingSaveRequest]) -> list[dict[str, object]]:
            return [
                {
                    "section_id": score.section_id,
                    "learner_state_suitability": score.learner_state_suitability,
                    "scaffolding_appropriateness": score.scaffolding_appropriateness,
                    "challenge_calibration": score.challenge_calibration,
                    "misconception_support": score.misconception_support,
                    "objective_preservation": score.objective_preservation,
                }
                for score in scores
            ]

        return await self.save_rating(
            db=db,
            hypothesis=Hypothesis.H2,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
            rubric_scores={},
            section_scores=_rows(payload.section_scores),
            base_section_scores=_rows(payload.base_section_scores)
            if payload.base_section_scores
            else None,
            diagnostic_scores={},
            notes=payload.notes,
        )

    async def summary(
        self,
        *,
        db: AsyncSession,
        artefact_id: str | None,
    ) -> JsonObject:
        """Event-type counts for one artefact (drives the dashboard event-rollup)."""
        events = await self.repository.list_events(db, artefact_id=artefact_id)
        counts = Counter(event.event_type for event in events)
        return {
            "artefact_id": artefact_id,
            "total_events": len(events),
            "by_type": dict(counts),
        }

    # ===== Per-packet DTO builders =====

    async def _packet_is_rater_ready(
        self,
        *,
        db: AsyncSession,
        packet: EvaluationPacket,
    ) -> bool:
        """Whether the packet's artefacts + manifests + (H2) sections all resolve cleanly."""
        try:
            runtime = await self.runtime.load_packet_runtime(db=db, packet=packet)
            primary_run = self.validation.primary_run_or_error(runtime=runtime, packet=packet)
            await self.validation.artefact_for_run(db=db, run=primary_run)
            if packet.hypothesis == Hypothesis.H2.value:
                focal_case = runtime.focal_case_by_id.get(packet.experiment_focal_case_id or "")
                if focal_case is None:
                    return False
                base_run = self.validation.h2_base_run_or_error(runtime=runtime, packet=packet)
                base_artefact = await self.validation.artefact_for_run(db=db, run=base_run)
                base_manifest = self.validation.review_pack_or_error(base_artefact)
                candidate_artefact = await self.validation.artefact_for_run(db=db, run=primary_run)
                candidate_manifest = self.validation.review_pack_or_error(candidate_artefact)
                await self.validation.h2_section_payloads(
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
        """Assemble the H1 packet detail DTO (pack-level rubric + candidate pack)."""
        primary_run = self.validation.primary_run_or_error(runtime=runtime, packet=packet)
        candidate_artefact = await self.validation.artefact_for_run(db=db, run=primary_run)
        candidate_manifest = self.validation.review_pack_or_error(candidate_artefact)
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis.H1,
            "status": packet.status,
            "lesson_title": runtime.experiment_context.lesson_title,
            "lesson_subtitle": runtime.experiment_context.lesson_subtitle,
            "objectives": self.payloads.objectives_payload(runtime.session_plan),
            "reference_sheet": self.payloads.reference_sheet_payload(
                runtime.session_plan,
                pack_manifest=candidate_manifest,
            ),
            "candidate_pack": self.payloads.review_pack_payload(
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
        """Assemble the H2 packet detail DTO (paired base/candidate + per-section sub-DTOs)."""
        primary_run = self.validation.primary_run_or_error(runtime=runtime, packet=packet)
        candidate_artefact = await self.validation.artefact_for_run(db=db, run=primary_run)
        candidate_manifest = self.validation.review_pack_or_error(candidate_artefact)
        focal_case = runtime.focal_case_by_id.get(packet.experiment_focal_case_id or "")
        if focal_case is None:
            raise EvaluationApplicationError(404, "focal_case_not_found")
        base_run = self.validation.h2_base_run_or_error(runtime=runtime, packet=packet)
        base_artefact = await self.validation.artefact_for_run(db=db, run=base_run)
        base_manifest = self.validation.review_pack_or_error(base_artefact)
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis.H2,
            "status": packet.status,
            "lesson_title": runtime.experiment_context.lesson_title,
            "lesson_subtitle": runtime.experiment_context.lesson_subtitle,
            "objectives": self.payloads.objectives_payload(runtime.session_plan),
            "base_pack": self.payloads.review_pack_payload(
                artefact=base_artefact,
                manifest=base_manifest,
            ),
            "focal_learner": self.payloads.learner_state_card_payload(
                focal_case=focal_case,
                session_plan=runtime.session_plan,
            ),
            "candidate_pack": self.payloads.review_pack_payload(
                artefact=candidate_artefact,
                manifest=candidate_manifest,
            ),
            "sections": await self.validation.h2_section_payloads(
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

    # ===== Small payload helpers =====

    def _packet_sort_key(self, *, packet_code: str, rater_id: str) -> str:
        """Per-rater deterministic packet order (hash-based, blinding-friendly)."""
        return hashlib.sha256(f"{rater_id}:{packet_code}".encode()).hexdigest()

    def _queue_item_payload(
        self,
        *,
        packet: EvaluationPacket,
        rating: EvaluationRating | None,
        rater_id: str,
    ) -> dict[str, object]:
        """One row of the rater queue (packet metadata + their existing rating, if any)."""
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis(packet.hypothesis),
            "status": packet.status,
            "created_at": packet.created_at,
            "rating": self._rating_payload(rating, rater_id=rater_id, packet=packet),
        }

    def _rating_payload(
        self,
        rating: EvaluationRating | None,
        *,
        rater_id: str | None,
        packet: EvaluationPacket,
    ) -> dict[str, object] | None:
        """Render an ``EvaluationRating`` to the rater-facing DTO (``None`` if no rating)."""
        if rating is None:
            return None
        return {
            "rating_id": rating.rating_id,
            "evaluation_packet_id": packet.evaluation_packet_id,
            "rater_id": rater_id or "",
            "hypothesis": Hypothesis(rating.hypothesis),
            "overall_score": rating.overall_score,
            "rubric_scores": dict(rating.rubric_scores or {}),
            "section_scores": rating.section_scores,
            "diagnostic_scores": rating.diagnostic_scores,
            "notes": rating.notes,
            "created_at": rating.created_at,
            "updated_at": rating.updated_at,
            "submitted_at": rating.submitted_at,
        }

    # Hypothesis-keyed dispatch for ``get_packet_detail`` — adding a hypothesis
    # adds one entry, not a new `if hyp == H1` branch.
    _DETAIL_BUILDER_BY_HYPOTHESIS = {
        Hypothesis.H1: _build_h1_packet_detail,
        Hypothesis.H2: _build_h2_packet_detail,
    }
