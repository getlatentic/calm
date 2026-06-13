"""Ports for the evaluation application layer (Dependency Inversion).

The application services depend on these Protocols, not on
``EvaluationRepository`` directly — see ``code-design-rules.md`` Rule 1. The
concrete SQLAlchemy implementation in ``infrastructure/repository.py``
structurally satisfies the port; tests substitute a fake.
"""

from __future__ import annotations

import uuid
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.infrastructure.models import (
    EvaluationAuditItem,
    EvaluationAuditRating,
    EvaluationPacket,
    EvaluationRater,
    EvaluationRating,
    RaterAssignment,
)
from app.domains.events.models.events import Event


class EvaluationRepositoryPort(Protocol):
    """The persistence surface the evaluation application services depend on."""

    # --- Rater identity ---
    async def get_rater(self, db: AsyncSession, *, rater_id: str) -> EvaluationRater | None: ...
    async def get_rater_by_name(
        self, db: AsyncSession, *, display_name: str
    ) -> EvaluationRater | None: ...
    async def get_rater_by_user_id(
        self, db: AsyncSession, *, user_id: uuid.UUID
    ) -> EvaluationRater | None: ...
    async def save_rater(self, db: AsyncSession, rater: EvaluationRater) -> EvaluationRater: ...
    async def list_raters(self, db: AsyncSession) -> list[EvaluationRater]: ...

    # --- Packet queue ---
    async def list_packets(
        self, db: AsyncSession, *, hypothesis: str
    ) -> list[EvaluationPacket]: ...
    async def get_packet(
        self, db: AsyncSession, *, evaluation_packet_id: str
    ) -> EvaluationPacket | None: ...
    async def get_packet_by_code(
        self, db: AsyncSession, *, packet_code: str
    ) -> EvaluationPacket | None: ...

    # --- Rating reads/writes ---
    async def get_rating(
        self,
        db: AsyncSession,
        *,
        evaluation_packet_db_id: uuid.UUID,
        rater_db_id: uuid.UUID,
    ) -> EvaluationRating | None: ...
    async def list_ratings_for_packets(
        self,
        db: AsyncSession,
        *,
        evaluation_packet_db_ids: list[uuid.UUID],
        rater_db_id: uuid.UUID,
    ) -> list[EvaluationRating]: ...
    async def list_all_ratings_for_packets(
        self, db: AsyncSession, *, evaluation_packet_db_ids: list
    ) -> list[EvaluationRating]: ...
    async def save_rating(self, db: AsyncSession, rating: EvaluationRating) -> EvaluationRating: ...

    # --- Source-audit items ---
    async def count_audit_items_for_execution(
        self, db: AsyncSession, *, execution_db_id: uuid.UUID
    ) -> int: ...
    async def save_audit_items(
        self, db: AsyncSession, items: list[EvaluationAuditItem]
    ) -> list[EvaluationAuditItem]: ...
    async def list_audit_items(self, db: AsyncSession) -> list[EvaluationAuditItem]: ...
    async def list_audit_items_for_executions(
        self, db: AsyncSession, *, execution_db_ids: list
    ) -> list[EvaluationAuditItem]: ...
    async def get_audit_item(
        self, db: AsyncSession, *, audit_item_id: str
    ) -> EvaluationAuditItem | None: ...

    # --- Source-audit ratings ---
    async def get_audit_rating(
        self,
        db: AsyncSession,
        *,
        audit_item_db_id: uuid.UUID,
        rater_db_id: uuid.UUID,
    ) -> EvaluationAuditRating | None: ...
    async def list_audit_ratings_for_items(
        self, db: AsyncSession, *, audit_item_db_ids: list
    ) -> list[EvaluationAuditRating]: ...
    async def save_audit_rating(
        self, db: AsyncSession, rating: EvaluationAuditRating
    ) -> EvaluationAuditRating: ...

    # --- Rater assignments (Phase H) ---
    async def find_assignment(
        self,
        db: AsyncSession,
        *,
        experiment_db_id: uuid.UUID,
        rater_db_id: uuid.UUID,
        hypothesis: str,
        scope_id: str,
    ) -> RaterAssignment | None: ...
    async def count_assignments_for_scope(
        self,
        db: AsyncSession,
        *,
        experiment_db_id: uuid.UUID,
        hypothesis: str,
        scope_id: str,
        exclude_adjudicators: bool = False,
        adjudicators_only: bool = False,
    ) -> int: ...
    async def save_assignment(
        self, db: AsyncSession, assignment: RaterAssignment
    ) -> RaterAssignment: ...
    async def list_assignments_for_rater(
        self, db: AsyncSession, *, rater_db_id: uuid.UUID
    ) -> list[RaterAssignment]: ...
    async def list_assignments_for_experiment(
        self, db: AsyncSession, *, experiment_db_id: uuid.UUID
    ) -> list[RaterAssignment]: ...

    # --- Event log ---
    async def list_events(self, db: AsyncSession, *, artefact_id: str | None) -> list[Event]: ...
