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
import uuid
from collections import Counter, defaultdict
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

# WeasyPrint is the active renderer for the expert rater packs (HTML/CSS -> PDF):
# it renders reading-note / excerpt markdown natively and carries full Unicode, so
# no ``■`` missing-glyph boxes. The reportlab modules (``audit_pack_pdf``,
# ``h1_worksheet_pdf``) are kept in place as a fallback; ``H1_MAJOR_ISSUE_FLAGS``
# still lives in (and is imported from) ``h1_worksheet_pdf`` as its source of truth.
from app.domains.evaluation.application.candidate_blinding import (
    BlindedCandidate,
    Candidate,
    blind_candidates,
)
from app.domains.evaluation.application.constants import H1_RUBRIC, H2_RUBRIC
from app.domains.evaluation.application.errors import EvaluationApplicationError
from app.domains.evaluation.application.h1_worksheet_pdf import H1_MAJOR_ISSUE_FLAGS
from app.domains.evaluation.application.h2_blinded_detail import (
    h2_blind_rating_payload,
    h2_blinded_candidates,
    h2_blinded_sections,
)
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
        """List the rater's ASSIGNED rater-ready packets, sorted deterministically per rater.

        Scoped by ``RaterAssignment`` — a rater only ever sees the packets their
        assignments cover (save was already scoped; the 2026-06-10 dress rehearsal
        showed the list leaked the global pool). No assignments → empty queue.
        """
        rater = await self.runtime.rater_or_error(db=db, rater_id=rater_id)
        packets = await self.repository.list_packets(db, hypothesis=hypothesis.value)
        packets = await self._assigned_packets(
            db, rater_db_id=rater.id, hypothesis=hypothesis, packets=packets
        )
        ready_packets: list[EvaluationPacket] = []
        for packet in packets:
            if await self._packet_is_rater_ready(db=db, packet=packet):
                ready_packets.append(packet)
        blinded = self._h1_blinded_by_packet(hypothesis, ready_packets, rater_id=rater.rater_id)
        if blinded:
            # H1 lesson-block order: lessons shuffle per rater, and within each
            # lesson the anonymous candidates run A → D so the rater works
            # through one lesson's candidates consecutively.
            ordered_packets = sorted(
                ready_packets,
                key=lambda packet: (
                    self._packet_sort_key(
                        packet_code=str(packet.execution_db_id), rater_id=rater.rater_id
                    ),
                    blinded[packet.evaluation_packet_id].display_order,
                ),
            )
        else:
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
                blinded=blinded.get(packet.evaluation_packet_id),
            )
            for packet in ordered_packets
        ]

    @staticmethod
    def _h1_blinded_by_packet(
        hypothesis: Hypothesis,
        packets: list[EvaluationPacket],
        *,
        rater_id: str,
    ) -> dict[str, BlindedCandidate]:
        """Blind H1 packets into anonymous candidates per lesson block.

        Each execution's packets (the lesson's C0–C3 conditions) form one group;
        the candidate id is the packet's public id and the per-rater randomised
        label ("Candidate A…D") never reveals the condition. Empty for H2 (its
        blinding lives inside the paired packet detail).
        """
        if hypothesis != Hypothesis.H1:
            return {}
        groups: dict[uuid.UUID, list[EvaluationPacket]] = defaultdict(list)
        for packet in packets:
            groups[packet.execution_db_id].append(packet)
        blinded: dict[str, BlindedCandidate] = {}
        for execution_db_id, group in groups.items():
            pool = [
                Candidate(
                    candidate_id=packet.evaluation_packet_id,
                    condition_code=str((packet.export_refs or {}).get("condition_code") or ""),
                )
                for packet in group
            ]
            for entry in blind_candidates(
                rater_id=rater_id, group_id=str(execution_db_id), candidates=pool
            ):
                blinded[entry.candidate_id] = entry
        return blinded

    async def _assigned_packets(
        self,
        db: AsyncSession,
        *,
        rater_db_id: uuid.UUID,
        hypothesis: Hypothesis,
        packets: list[EvaluationPacket],
    ) -> list[EvaluationPacket]:
        """Filter a hypothesis pool to the packets the rater's assignments cover.

        H2 assignments scope one focal learner (``scope_id`` = the packet's
        ``experiment_focal_case_id``). H1 assignments scope one lesson — the
        assignment's ``experiment_db_id`` covers every packet of that
        experiment's executions.
        """
        assignments = await self.repository.list_assignments_for_rater(
            db, rater_db_id=rater_db_id
        )
        relevant = [a for a in assignments if a.hypothesis == hypothesis.value]
        if not relevant:
            return []
        if hypothesis == Hypothesis.H2:
            allowed_focal_cases = {assignment.scope_id for assignment in relevant}
            return [
                packet
                for packet in packets
                if (packet.experiment_focal_case_id or "") in allowed_focal_cases
            ]
        executions = await self.experiment_repository.list_executions_for_experiments(
            db, experiment_db_ids=[assignment.experiment_db_id for assignment in relevant]
        )
        allowed_executions = {execution.id for execution in executions}
        return [packet for packet in packets if packet.execution_db_id in allowed_executions]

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
        if rating is not None and hypothesis == Hypothesis.H1:
            # Lock-per-candidate (Protocol §3): an H1 candidate's score is locked
            # once submitted, so each anonymous candidate in a lesson block is
            # rated independently rather than revised against its siblings.
            raise EvaluationApplicationError(409, "h1_rating_locked")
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
        """Save an H2 rating: blinded candidate-keyed scores, de-anonymised server-side.

        The rater submits scores keyed by anonymous ``candidate_id`` (never P0/P1);
        this resolves each id back to its condition and persists the existing nested
        candidate/base shape. The legacy ``section_scores``/``base_section_scores``
        fields are still accepted for old clients.
        """
        section_scores, base_section_scores = await self._h2_save_rows(
            db=db, evaluation_packet_id=evaluation_packet_id, payload=payload
        )
        return await self.save_rating(
            db=db,
            hypothesis=Hypothesis.H2,
            evaluation_packet_id=evaluation_packet_id,
            rater_id=rater_id,
            rubric_scores={},
            section_scores=section_scores,
            base_section_scores=base_section_scores,
            diagnostic_scores={},
            notes=payload.notes,
        )

    async def _h2_save_rows(
        self,
        *,
        db: AsyncSession,
        evaluation_packet_id: str,
        payload: H2PacketRatingSaveRequest,
    ) -> tuple[list[dict[str, object]] | None, list[dict[str, object]] | None]:
        """Resolve an H2 save payload to (candidate P1 rows, base P0 rows).

        Blinded path: every expected candidate id must be scored exactly once —
        unknown or missing candidates are a 422 (``h2_candidate_scores_incomplete``),
        duplicates ``h2_candidate_duplicate``. Legacy path passes the rows through.
        """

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

        if payload.candidate_section_scores:
            packet = await self.runtime.packet_or_error(
                db=db, evaluation_packet_id=evaluation_packet_id
            )
            runtime = await self.runtime.load_packet_runtime(db=db, packet=packet)
            primary_run = self.validation.primary_run_or_error(runtime=runtime, packet=packet)
            base_run = self.validation.h2_base_run_or_error(runtime=runtime, packet=packet)
            p0_run_id = base_run.experiment_condition_run_id
            p1_run_id = primary_run.experiment_condition_run_id
            rows_by_candidate: dict[str, list[dict[str, object]]] = {}
            for entry in payload.candidate_section_scores:
                if entry.candidate_id in rows_by_candidate:
                    raise EvaluationApplicationError(422, "h2_candidate_duplicate")
                rows_by_candidate[entry.candidate_id] = _rows(entry.section_scores)
            if set(rows_by_candidate) != {p0_run_id, p1_run_id}:
                raise EvaluationApplicationError(422, "h2_candidate_scores_incomplete")
            base_rows = rows_by_candidate[p0_run_id] if p0_run_id != p1_run_id else None
            return rows_by_candidate[p1_run_id], base_rows

        if not payload.section_scores:
            raise EvaluationApplicationError(422, "h2_section_scores_required")
        return (
            _rows(payload.section_scores),
            _rows(payload.base_section_scores) if payload.base_section_scores else None,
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
        """Assemble the H1 packet detail DTO (pack-level rubric + candidate pack).

        BLINDED: the packet is presented as one anonymous candidate of its lesson
        block ("Candidate B · 4 candidates in this lesson") — the rater never sees
        which condition produced it.
        """
        primary_run = self.validation.primary_run_or_error(runtime=runtime, packet=packet)
        candidate_artefact = await self.validation.artefact_for_run(db=db, run=primary_run)
        candidate_manifest = self.validation.review_pack_or_error(candidate_artefact)
        siblings = [
            sibling
            for sibling in await self.repository.list_packets(db, hypothesis=Hypothesis.H1.value)
            if sibling.execution_db_id == packet.execution_db_id
        ]
        blinded = self._h1_blinded_by_packet(Hypothesis.H1, siblings, rater_id=rater_id).get(
            packet.evaluation_packet_id
        )
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis.H1,
            "status": packet.status,
            "candidate_label": blinded.label if blinded else None,
            "candidate_count": len(siblings),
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
        """Assemble the H2 packet detail DTO as BLINDED candidates (Protocol §4).

        Internally the packs are base (P0) and personalised candidate (P1); the rater
        sees them as anonymous "Candidate A/B" in a per-rater randomised order, with
        the candidate -> condition mapping kept server-side. The existing rating is
        re-keyed by candidate id the same way so prefill stays blinded.
        """
        primary_run = self.validation.primary_run_or_error(runtime=runtime, packet=packet)
        candidate_artefact = await self.validation.artefact_for_run(db=db, run=primary_run)
        candidate_manifest = self.validation.review_pack_or_error(candidate_artefact)
        focal_case = runtime.focal_case_by_id.get(packet.experiment_focal_case_id or "")
        if focal_case is None:
            raise EvaluationApplicationError(404, "focal_case_not_found")
        base_run = self.validation.h2_base_run_or_error(runtime=runtime, packet=packet)
        base_artefact = await self.validation.artefact_for_run(db=db, run=base_run)
        base_manifest = self.validation.review_pack_or_error(base_artefact)
        p0_run_id = base_run.experiment_condition_run_id
        p1_run_id = primary_run.experiment_condition_run_id
        sections = await self.validation.h2_section_payloads(
            db=db,
            runtime=runtime,
            base_artefact=base_artefact,
            base_manifest=base_manifest,
            candidate_artefact=candidate_artefact,
            candidate_manifest=candidate_manifest,
        )
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis.H2,
            "status": packet.status,
            "lesson_title": runtime.experiment_context.lesson_title,
            "lesson_subtitle": runtime.experiment_context.lesson_subtitle,
            "objectives": self.payloads.objectives_payload(runtime.session_plan),
            "focal_learner": self.payloads.learner_state_card_payload(
                focal_case=focal_case,
                session_plan=runtime.session_plan,
            ),
            "candidates": h2_blinded_candidates(
                rater_id=rater_id,
                packet_public_id=packet.evaluation_packet_id,
                p0_run_id=p0_run_id,
                p1_run_id=p1_run_id,
                pack_manifest_by_run={
                    p0_run_id: self.payloads.review_pack_manifest_payload(base_manifest),
                    p1_run_id: self.payloads.review_pack_manifest_payload(candidate_manifest),
                },
            ),
            "sections": h2_blinded_sections(
                sections, p0_run_id=p0_run_id, p1_run_id=p1_run_id
            ),
            "rubric": _rubric_for_display(H2_RUBRIC),
            "existing_rating": h2_blind_rating_payload(
                self._rating_payload(rating, rater_id=rater_id, packet=packet),
                p0_run_id=p0_run_id,
                p1_run_id=p1_run_id,
            ),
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
        blinded: BlindedCandidate | None = None,
    ) -> dict[str, object]:
        """One row of the rater queue (packet metadata + their existing rating, if any)."""
        rating_payload = self._rating_payload(rating, rater_id=rater_id, packet=packet)
        if rating_payload is not None and packet.hypothesis == Hypothesis.H2.value:
            # The stored per-section scores carry "candidate"/"base" role keys that
            # would unblind the H2 packs. Queue rows only need rated-or-not + the
            # overall score; the detail endpoint serves a blinded re-keyed version.
            rating_payload["section_scores"] = None
        return {
            "evaluation_packet_id": packet.evaluation_packet_id,
            "packet_code": packet.packet_code,
            "hypothesis": Hypothesis(packet.hypothesis),
            "status": packet.status,
            "created_at": packet.created_at,
            "rating": rating_payload,
            # H1 blinding: the anonymous per-lesson label ("Candidate A…D") and an
            # opaque lesson-group key so the UI can render lesson blocks. H2 rows
            # carry None — their candidates live inside the packet detail.
            "candidate_label": blinded.label if blinded else None,
            "group_key": str(packet.execution_db_id) if blinded else None,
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
