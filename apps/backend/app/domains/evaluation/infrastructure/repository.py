from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.infrastructure.models import EvaluationRater, EvaluationRating
from app.domains.events.models.events import Event
from app.domains.experiments.domain.types import PacketStatus
from app.domains.experiments.infrastructure.models import EvaluationPacket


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

    async def save_rater(
        self,
        db: AsyncSession,
        rater: EvaluationRater,
    ) -> EvaluationRater:
        db.add(rater)
        await db.commit()
        await db.refresh(rater)
        return rater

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
        evaluation_packet_db_id,
        rater_db_id,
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
        evaluation_packet_db_ids: list,
        rater_db_id,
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
