from __future__ import annotations

import uuid

from sqlalchemy import select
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
from app.shared.experiment_enums import PacketStatus


class EvaluationRepository:
    async def get_rater(
        self,
        db: AsyncSession,
        *,
        rater_id: str,
    ) -> EvaluationRater | None:
        result = await db.execute(
            select(EvaluationRater).where(EvaluationRater.rater_id == rater_id)
        )
        return result.scalars().first()

    async def list_raters(self, db: AsyncSession) -> list[EvaluationRater]:
        """Every rater profile, newest last — drives the admin picker."""
        result = await db.execute(
            select(EvaluationRater).order_by(EvaluationRater.display_name.asc())
        )
        return list(result.scalars().all())

    async def get_rater_by_name(
        self,
        db: AsyncSession,
        *,
        display_name: str,
    ) -> EvaluationRater | None:
        result = await db.execute(
            select(EvaluationRater).where(EvaluationRater.display_name == display_name)
        )
        return result.scalars().first()

    async def get_rater_by_user_id(
        self,
        db: AsyncSession,
        *,
        user_id: uuid.UUID,
    ) -> EvaluationRater | None:
        """The human rater profile bound to this login user (None for synthetic)."""
        result = await db.execute(select(EvaluationRater).where(EvaluationRater.user_id == user_id))
        return result.scalars().first()

    async def save_rater(
        self,
        db: AsyncSession,
        rater: EvaluationRater,
    ) -> EvaluationRater:
        db.add(rater)
        await db.commit()
        await db.refresh(rater)
        return rater

    async def create_rater_for_user(
        self,
        db: AsyncSession,
        *,
        rater_public_id: str,
        display_name: str,
        user_id: uuid.UUID,
    ) -> EvaluationRater:
        """Mint an EvaluationRater bound to a user row (Phase I onboarding)."""
        rater = EvaluationRater(
            rater_id=rater_public_id,
            display_name=display_name,
            user_id=user_id,
        )
        return await self.save_rater(db, rater)

    async def list_packets(
        self,
        db: AsyncSession,
        *,
        hypothesis: str,
    ) -> list[EvaluationPacket]:
        result = await db.execute(
            select(EvaluationPacket)
            .where(
                EvaluationPacket.hypothesis == hypothesis,
                EvaluationPacket.status == PacketStatus.READY.value,
            )
            .order_by(EvaluationPacket.created_at.asc())
        )
        return list(result.scalars().all())

    async def get_packet(
        self,
        db: AsyncSession,
        *,
        evaluation_packet_id: str,
    ) -> EvaluationPacket | None:
        result = await db.execute(
            select(EvaluationPacket).where(
                EvaluationPacket.evaluation_packet_id == evaluation_packet_id
            )
        )
        return result.scalars().first()

    async def get_packet_by_code(
        self,
        db: AsyncSession,
        *,
        packet_code: str,
    ) -> EvaluationPacket | None:
        result = await db.execute(
            select(EvaluationPacket).where(EvaluationPacket.packet_code == packet_code)
        )
        return result.scalars().first()

    async def get_rating(
        self,
        db: AsyncSession,
        *,
        evaluation_packet_db_id: uuid.UUID,
        rater_db_id: uuid.UUID,
    ) -> EvaluationRating | None:
        result = await db.execute(
            select(EvaluationRating).where(
                EvaluationRating.evaluation_packet_db_id == evaluation_packet_db_id,
                EvaluationRating.rater_db_id == rater_db_id,
            )
        )
        return result.scalars().first()

    async def list_ratings_for_packets(
        self,
        db: AsyncSession,
        *,
        evaluation_packet_db_ids: list[uuid.UUID],
        rater_db_id: uuid.UUID,
    ) -> list[EvaluationRating]:
        if not evaluation_packet_db_ids:
            return []
        result = await db.execute(
            select(EvaluationRating).where(
                EvaluationRating.evaluation_packet_db_id.in_(evaluation_packet_db_ids),
                EvaluationRating.rater_db_id == rater_db_id,
            )
        )
        return list(result.scalars().all())

    async def list_all_ratings_for_packets(
        self,
        db: AsyncSession,
        *,
        evaluation_packet_db_ids: list,
    ) -> list[EvaluationRating]:
        """Every rater's rating for the given packets (for results aggregation)."""
        if not evaluation_packet_db_ids:
            return []
        result = await db.execute(
            select(EvaluationRating).where(
                EvaluationRating.evaluation_packet_db_id.in_(evaluation_packet_db_ids)
            )
        )
        return list(result.scalars().all())

    async def save_rating(
        self,
        db: AsyncSession,
        rating: EvaluationRating,
    ) -> EvaluationRating:
        db.add(rating)
        await db.commit()
        await db.refresh(rating)
        return rating

    # --- Source-grounding audit ---

    async def count_audit_items_for_execution(
        self,
        db: AsyncSession,
        *,
        execution_db_id: uuid.UUID,
    ) -> int:
        result = await db.execute(
            select(EvaluationAuditItem.id).where(
                EvaluationAuditItem.execution_db_id == execution_db_id
            )
        )
        return len(list(result.scalars().all()))

    async def save_audit_items(
        self,
        db: AsyncSession,
        items: list[EvaluationAuditItem],
    ) -> list[EvaluationAuditItem]:
        for item in items:
            db.add(item)
        await db.commit()
        return items

    async def list_audit_items(self, db: AsyncSession) -> list[EvaluationAuditItem]:
        result = await db.execute(
            select(EvaluationAuditItem).order_by(EvaluationAuditItem.created_at.asc())
        )
        return list(result.scalars().all())

    async def list_audit_items_for_executions(
        self,
        db: AsyncSession,
        *,
        execution_db_ids: list,
    ) -> list[EvaluationAuditItem]:
        if not execution_db_ids:
            return []
        result = await db.execute(
            select(EvaluationAuditItem)
            .where(EvaluationAuditItem.execution_db_id.in_(execution_db_ids))
            .order_by(EvaluationAuditItem.created_at.asc())
        )
        return list(result.scalars().all())

    async def get_audit_item(
        self,
        db: AsyncSession,
        *,
        audit_item_id: str,
    ) -> EvaluationAuditItem | None:
        result = await db.execute(
            select(EvaluationAuditItem).where(EvaluationAuditItem.audit_item_id == audit_item_id)
        )
        return result.scalars().first()

    async def get_audit_rating(
        self,
        db: AsyncSession,
        *,
        audit_item_db_id: uuid.UUID,
        rater_db_id: uuid.UUID,
    ) -> EvaluationAuditRating | None:
        result = await db.execute(
            select(EvaluationAuditRating).where(
                EvaluationAuditRating.audit_item_db_id == audit_item_db_id,
                EvaluationAuditRating.rater_db_id == rater_db_id,
            )
        )
        return result.scalars().first()

    async def list_audit_ratings_for_items(
        self,
        db: AsyncSession,
        *,
        audit_item_db_ids: list,
    ) -> list[EvaluationAuditRating]:
        if not audit_item_db_ids:
            return []
        result = await db.execute(
            select(EvaluationAuditRating).where(
                EvaluationAuditRating.audit_item_db_id.in_(audit_item_db_ids)
            )
        )
        return list(result.scalars().all())

    async def save_audit_rating(
        self,
        db: AsyncSession,
        rating: EvaluationAuditRating,
    ) -> EvaluationAuditRating:
        db.add(rating)
        await db.commit()
        await db.refresh(rating)
        return rating

    async def list_events(
        self,
        db: AsyncSession,
        *,
        artefact_id: str | None,
    ) -> list[Event]:
        stmt = select(Event)
        if artefact_id:
            stmt = stmt.filter(Event.artefact_id == artefact_id)
        result = await db.execute(stmt)
        return list(result.scalars().all())

    # --- Rater assignments (Phase H) ---

    async def find_assignment(
        self,
        db: AsyncSession,
        *,
        experiment_db_id: uuid.UUID,
        rater_db_id: uuid.UUID,
        hypothesis: str,
        scope_id: str,
    ) -> RaterAssignment | None:
        """One assignment by its unique (experiment, rater, hypothesis, scope) key."""
        result = await db.execute(
            select(RaterAssignment).where(
                RaterAssignment.experiment_db_id == experiment_db_id,
                RaterAssignment.rater_db_id == rater_db_id,
                RaterAssignment.hypothesis == hypothesis,
                RaterAssignment.scope_id == scope_id,
            )
        )
        return result.scalars().first()

    async def count_assignments_for_scope(
        self,
        db: AsyncSession,
        *,
        experiment_db_id: uuid.UUID,
        hypothesis: str,
        scope_id: str,
        exclude_adjudicators: bool = False,
        adjudicators_only: bool = False,
    ) -> int:
        """How many raters are already on this scope.

        ``exclude_adjudicators`` and ``adjudicators_only`` are mutually
        exclusive partitions — exactly one slot or all rows.

        This count gates a cap and runs inside the serialized assignment path
        (the caller holds the experiment-row ``FOR UPDATE`` lock), so it MUST be
        a **locking read**. Under MySQL's default REPEATABLE READ a plain
        ``COUNT`` reads the transaction's snapshot — fixed at the caller's first
        read, *before* a rival's assignment committed — so every racer would see
        "under cap" and overflow it even while serialized. ``FOR UPDATE`` reads
        the latest committed rows instead. We count rows in Python rather than
        ``COUNT(*) ... FOR UPDATE`` because aggregate locking reads are an
        ambiguous corner; selecting the ids to lock is unambiguous.
        """
        stmt = select(RaterAssignment.id).where(
            RaterAssignment.experiment_db_id == experiment_db_id,
            RaterAssignment.hypothesis == hypothesis,
            RaterAssignment.scope_id == scope_id,
        )
        if exclude_adjudicators:
            stmt = stmt.where(RaterAssignment.is_adjudicator.is_(False))
        elif adjudicators_only:
            stmt = stmt.where(RaterAssignment.is_adjudicator.is_(True))
        return len((await db.execute(stmt.with_for_update())).scalars().all())

    async def save_assignment(
        self, db: AsyncSession, assignment: RaterAssignment
    ) -> RaterAssignment:
        db.add(assignment)
        await db.commit()
        await db.refresh(assignment)
        return assignment

    async def list_assignments_for_rater(
        self, db: AsyncSession, *, rater_db_id: uuid.UUID
    ) -> list[RaterAssignment]:
        """Every active assignment for a rater (drives /my-queue)."""
        result = await db.execute(
            select(RaterAssignment)
            .where(RaterAssignment.rater_db_id == rater_db_id)
            .order_by(RaterAssignment.created_at.asc())
        )
        return list(result.scalars().all())

    async def list_assignments_for_experiment(
        self, db: AsyncSession, *, experiment_db_id: uuid.UUID
    ) -> list[RaterAssignment]:
        result = await db.execute(
            select(RaterAssignment)
            .where(RaterAssignment.experiment_db_id == experiment_db_id)
            .order_by(RaterAssignment.hypothesis.asc(), RaterAssignment.created_at.asc())
        )
        return list(result.scalars().all())
