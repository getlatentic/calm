"""Source-grounding audit lane (C2-C4).

Materialise audit items, render the offline audit pack, and run the rater
audit queue / detail / save flow.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from typing import TYPE_CHECKING, cast

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.types.post_class_review_pack.schemas import PostClassReviewPack
from app.domains.evaluation.api.schemas import SourceAuditRatingSaveRequest
from app.domains.evaluation.application import source_audit_builder
from app.domains.evaluation.application.assignment_scope import AssignmentScope
from app.domains.evaluation.application.constants import (
    _SOURCE_AUDIT_CRITERION_IDS,
    SOURCE_AUDIT_CRITERIA,
)
from app.domains.evaluation.application.errors import EvaluationApplicationError, bounded_int
from app.domains.evaluation.application.ports import EvaluationRepositoryPort
from app.domains.evaluation.application.source_record_format import friendly_source_record_id

# WeasyPrint is the active renderer for the expert rater packs (HTML/CSS -> PDF):
# it renders reading-note / excerpt markdown natively and carries full Unicode, so
# no ``■`` missing-glyph boxes. The reportlab modules (``audit_pack_pdf``,
# ``h1_worksheet_pdf``) are kept in place as a fallback; ``H1_MAJOR_ISSUE_FLAGS``
# still lives in (and is imported from) ``h1_worksheet_pdf`` as its source of truth.
from app.domains.evaluation.application.worksheet_html.audit_renderer import (
    render_source_audit_pack_html_pdf,
)
from app.domains.evaluation.domain.types import AuditItemStatus
from app.domains.evaluation.infrastructure.models import (
    EvaluationAuditItem,
    EvaluationAuditRating,
)
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.expert_content.models.textbook import TextbookRecord
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now

if TYPE_CHECKING:
    pass


# Rater-facing audit excerpt cleanup. Inline ``REF-N`` markers and the LLM's
# editorial parenthesised ``(Sources: REF-1 for X; REF-2 for Y.)`` annotation
# are stripped from the excerpt the API returns — the rater anchors against
# the right-column cited source label, so the markers add noise without help.
# Mirrors the worksheet renderer's strip on the PDF side so both surfaces
# present the same text.
_AUDIT_INLINE_REF_RE = re.compile(
    r"\s*(?:\(\s*REF-\d+\s*\)|\[\s*REF-\d+\s*\]|\bREF-\d+\b)",
    re.IGNORECASE,
)
_AUDIT_EDITORIAL_SOURCES_RE = re.compile(
    r"\s*\(\s*sources?\s*:[^()]*\)",
    re.IGNORECASE,
)
_AUDIT_SOURCES_LINE_RE = re.compile(
    r"^[ \t]*_?\s*sources?\s*:.*?_?[ \t]*$",
    re.IGNORECASE | re.MULTILINE,
)


def _strip_audit_excerpt(text: str | None) -> str | None:
    """Strip REF-N markers + editorial sources from an audit excerpt for display."""
    if text is None:
        return None
    cleaned = _AUDIT_EDITORIAL_SOURCES_RE.sub("", text)
    cleaned = _AUDIT_SOURCES_LINE_RE.sub("", cleaned)
    cleaned = _AUDIT_INLINE_REF_RE.sub("", cleaned)
    return cleaned.strip() or None


class AuditApplicationService:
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
        self.assignment_scope = AssignmentScope(self.repository, self.experiment_repository)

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
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise EvaluationApplicationError(404, "experiment_not_found")

        experiment_context = await self.experiment_context_service.get_experiment_context(
            db=db, experiment=experiment
        )
        if experiment_context.plan_version is None:
            raise EvaluationApplicationError(409, "experiment_plan_not_authored")
        session_plan = SessionPlanView.model_validate(
            experiment_context.plan_version.session_plan or {}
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
            # Lock the execution FIRST so the idempotency count below is serialized: two
            # concurrent builds for the same execution (a synthetic loop racing an admin build)
            # otherwise both read "0 existing" off their own snapshots and double-insert the
            # audit items (there's no unique on EvaluationAuditItem). The FOR UPDATE lock taken
            # before the count makes the second builder wait, then see the first's committed rows.
            await self.experiment_repository.lock_execution_by_public_id(db, execution.execution_id)
            existing = await self.repository.count_audit_items_for_execution(
                db, execution_db_id=execution.id
            )
            if existing > 0:
                skipped_executions += 1
                continue
            candidates: list[JsonObject] = []
            # Cited figures live in the pack manifest beside the explanations;
            # accumulate the {record_id -> {url, caption}} map across every
            # C2-C4 artefact so the per-item loop below can attach the figure
            # by resolved record_id (same key the snippet lookup uses).
            figures: dict[str, dict[str, str | None]] = {}
            for run in await self.experiment_repository.list_condition_runs(db, execution.id):
                if run.condition_code not in source_audit_builder.AUDIT_CONDITIONS:
                    continue
                artefact = await self.artefact_repository.current_artefact_for_condition_run(
                    db, run.experiment_condition_run_id
                )
                if artefact is None:
                    continue
                pack = PostClassReviewPack.model_validate(artefact.manifest)
                candidates.extend(
                    source_audit_builder.candidate_audit_items(
                        condition_code=run.condition_code,
                        condition_run_id=run.experiment_condition_run_id,
                        lesson_id=lesson_id,
                        pack=pack,
                        objective_text_by_id=objective_text_by_id,
                        scope_boundary=scope_boundary,
                    )
                )
                figures.update(source_audit_builder.figures_by_record_id(pack))
            kept, dropped_here = source_audit_builder.sample_items(candidates)
            dropped += dropped_here
            items: list[EvaluationAuditItem] = []
            for candidate in kept:
                record_id = ref_record.get(str(candidate.get("source_ref") or "")) or None
                snippet = await self._textbook_snippet(db, record_id) if record_id else None
                figure = figures.get(record_id) if record_id else None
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
                        figure_url=figure["url"] if figure else None,
                        figure_caption=figure["caption"] if figure else None,
                        scope_boundary=cast(str | None, candidate.get("scope_boundary")),
                        status=AuditItemStatus.READY,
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
        experiment = await self.experiment_repository.get_experiment(db, experiment_id)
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
                    "figure_url": item.figure_url,
                    "figure_caption": item.figure_caption,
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
        """This rater's *assigned* source-audit items (empty when none assigned).

        Scoped to ``rater_assignments`` (hypothesis ``audit``, ``scope_id`` ==
        ``audit_item_id``); an unassigned rater — or one with no rater identity —
        gets an empty queue rather than every item in the pool.
        """
        rater = await self.repository.get_rater(db, rater_id=rater_id)
        if rater is None:
            return []
        assigned_item_ids = await self.assignment_scope.assigned_audit_item_ids(
            db=db, rater_db_id=rater.id
        )
        items = [
            item
            for item in await self.repository.list_audit_items(db)
            if item.audit_item_id in assigned_item_ids
        ]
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
                # Surface the friendly objective text so the rater-facing queue
                # can show "Common multiples · cited REF-1" instead of "lop01".
                "objective_text": item.objective_text,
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
    ) -> dict[str, object]:
        item = await self.repository.get_audit_item(db, audit_item_id=audit_item_id)
        if item is None:
            raise EvaluationApplicationError(404, "audit_item_not_found")
        existing = await self._existing_audit_rating(db, item=item, rater_id=rater_id)
        # Rater-facing display: friendly source label and the excerpt with
        # inline REF-N markers stripped (the rater anchors against the
        # right-column cited source). The raw `item.source_record_id` stays
        # in the DB / analysis paths.
        return {
            "audit_item_id": item.audit_item_id,
            "condition_code": item.condition_code,
            "lesson_objective_id": item.lesson_objective_id,
            "objective_text": item.objective_text,
            "generated_excerpt": _strip_audit_excerpt(item.generated_excerpt),
            "source_ref": item.source_ref,
            "source_record_id": friendly_source_record_id(item.source_record_id),
            "source_excerpt": item.source_excerpt,
            "figure_url": item.figure_url,
            "figure_caption": item.figure_caption,
            "scope_boundary": item.scope_boundary,
            "criteria": list(SOURCE_AUDIT_CRITERIA),
            "existing_rating": self._audit_rating_payload(existing),
        }

    async def save_audit_rating(
        self,
        *,
        db: AsyncSession,
        audit_item_id: str,
        rater_id: str,
        payload: SourceAuditRatingSaveRequest,
    ) -> JsonObject:
        """Persist an audit rating from the typed request — owns the criterion shape.

        Returns a JSON-serialisable dict (not the ORM row) so the route handler
        can ``SourceAuditRatingResponse.model_validate`` it directly, matching
        the H1/H2 save-rating contract (which also return dicts via
        ``save_rating`` -> ``_evaluation_rating_payload``).
        """
        item = await self.repository.get_audit_item(db, audit_item_id=audit_item_id)
        if item is None:
            raise EvaluationApplicationError(404, "audit_item_not_found")
        rater = await self.repository.get_rater(db, rater_id=rater_id)
        if rater is None:
            raise EvaluationApplicationError(404, "rater_not_found")
        # Defense in depth: the queue hides unassigned items, but a rater must
        # not be able to score an item they were never assigned by PUTting its id.
        assigned_item_ids = await self.assignment_scope.assigned_audit_item_ids(
            db=db, rater_db_id=rater.id
        )
        if audit_item_id not in assigned_item_ids:
            raise EvaluationApplicationError(403, "rater_not_assigned_to_audit_item")
        scores: Mapping[str, object] = {
            "source_relevance": payload.source_relevance,
            "support_sufficiency": payload.support_sufficiency,
            "faithfulness": payload.faithfulness,
            "scope_correctness": payload.scope_correctness,
        }
        validated = {
            criterion_id: bounded_int(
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
                notes=payload.notes,
                updated_at=utc_now(),
                submitted_at=utc_now(),
            )
        else:
            for criterion_id, value in validated.items():
                setattr(existing, criterion_id, value)
            existing.source_grounding_score = composite
            existing.notes = payload.notes
            existing.updated_at = utc_now()
            existing.submitted_at = utc_now()
        try:
            saved = await self.repository.save_audit_rating(db, existing)
        except IntegrityError as exc:
            # Concurrent first-submit by the same rater on this item won the
            # (audit_item, rater) unique race — surface a clean 409.
            await db.rollback()
            raise EvaluationApplicationError(409, "audit_rating_already_submitted") from exc
        # ``_audit_rating_payload`` never returns None for a fresh save; assert
        # at the type seam so the route's response stays narrow.
        payload_dict = self._audit_rating_payload(saved)
        if payload_dict is None:  # pragma: no cover — repository always returns a row
            raise EvaluationApplicationError(500, "audit_rating_save_returned_no_payload")
        return payload_dict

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
