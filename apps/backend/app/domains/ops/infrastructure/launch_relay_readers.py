"""Adapters for the launch-relay health signals."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain.launch_events import DeliveryState
from app.domains.experiments.infrastructure.launch_relay_wiring import (
    RELAY_LAST_ERROR_KEY,
    RELAY_LAST_SUCCESS_KEY,
)
from app.domains.experiments.infrastructure.models import ExperimentLaunchEvent
from app.infra.redis_client import get_async_redis_client


class RedisLaunchRelayHeartbeat:
    """The stamps the relay writes after each completed pass."""

    async def last_success_at(self) -> datetime | None:
        return await self._read(RELAY_LAST_SUCCESS_KEY)

    async def last_error_at(self) -> datetime | None:
        return await self._read(RELAY_LAST_ERROR_KEY)

    async def _read(self, key: str) -> datetime | None:
        client = get_async_redis_client()
        raw = await client.get(key)
        if raw is None:
            return None
        text = raw.decode() if isinstance(raw, bytes) else raw
        return datetime.fromisoformat(text)


class SqlAlchemyPendingLaunchEvents:
    """The oldest intent still waiting on the relay."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def oldest_pending_created_at(self) -> datetime | None:
        statement = (
            select(ExperimentLaunchEvent.created_at)
            .where(ExperimentLaunchEvent.delivery_state == DeliveryState.PENDING)
            .order_by(ExperimentLaunchEvent.created_at)
            .limit(1)
        )
        return (await self._session.execute(statement)).scalar_one_or_none()
