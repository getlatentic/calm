"""Composition root for the ops HTTP surface.

Relay liveness reads two different stores — the heartbeat the tick stamps in Redis and the
oldest intent still sitting in the outbox — so each adapter is bound to its connection here
rather than in the route.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.ops.application.launch_relay_health import (
    LaunchRelayHeartbeat,
    PendingLaunchEvents,
)
from app.domains.ops.infrastructure.launch_relay_readers import (
    RedisLaunchRelayHeartbeat,
    SqlAlchemyPendingLaunchEvents,
)
from app.infra.redis_client import get_async_redis_client


async def launch_relay_heartbeat() -> AsyncGenerator[LaunchRelayHeartbeat, None]:
    """The stamps each completed relay pass writes.

    ``get_async_redis_client`` builds a fresh connection pool per call, so the two stamps
    share one client that is closed with the request — the ops panel polls this every few
    seconds.
    """
    client = get_async_redis_client()
    try:
        yield RedisLaunchRelayHeartbeat(client)
    finally:
        await client.aclose()


def pending_launch_events(db: AsyncSession = Depends(get_db)) -> PendingLaunchEvents:
    """The oldest launch intent still waiting on the relay."""
    return SqlAlchemyPendingLaunchEvents(db)
