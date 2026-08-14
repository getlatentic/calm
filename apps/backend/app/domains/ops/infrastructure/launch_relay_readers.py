"""Adapters for the launch-relay health signals."""

from __future__ import annotations

from datetime import datetime

from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain.launch_events import DeliveryState
from app.domains.experiments.infrastructure.launch_relay_wiring import (
    RELAY_LAST_ERROR_KEY,
    RELAY_LAST_SUCCESS_KEY,
)
from app.domains.experiments.infrastructure.models import ExperimentLaunchEvent


class RedisLaunchRelayHeartbeat:
    """The stamps the relay writes after each completed pass."""

    def __init__(self, client: Redis) -> None:
        self._client = client

    async def last_success_at(self) -> datetime | None:
        return await self._read(RELAY_LAST_SUCCESS_KEY)

    async def last_error_at(self) -> datetime | None:
        return await self._read(RELAY_LAST_ERROR_KEY)

    async def _read(self, key: str) -> datetime | None:
        stamped = await self._client.get(key)
        return None if stamped is None else datetime.fromisoformat(stamped)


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
