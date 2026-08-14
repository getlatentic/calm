"""Worker composition root for the launch-event relay.

The HTTP composition root binds a request session; the relay runs with none, so it opens
its own and owns closing it.
"""

from __future__ import annotations

import logging

from app.db.session import AsyncSessionLocal
from app.domains.experiments.application.execution_dispatch import publish_launch_event
from app.domains.experiments.application.launch_relay import (
    ReconcileLaunchEvents,
    RelayLaunchEvents,
    RelayLaunchEventsInput,
)
from app.domains.experiments.infrastructure.sqlalchemy_launch_relay_store import (
    SqlAlchemyLaunchRelayStore,
)
from app.infra.redis_client import get_async_redis_client
from app.shared.time import utc_now

logger = logging.getLogger(__name__)

# A completed pass stamps LAST_SUCCESS even when it moved nothing: a stale value means the
# timer stopped, which a PENDING-age alert alone cannot distinguish from a failing relay.
RELAY_LAST_SUCCESS_KEY = "ptt:launch_relay:last_success_at"
RELAY_LAST_ERROR_KEY = "ptt:launch_relay:last_error_at"


async def _stamp(key: str, other: str | None = None) -> None:
    """Record when a pass finished. Best effort: a dead Redis must not fail the tick."""
    try:
        client = get_async_redis_client()
        await client.set(key, utc_now().isoformat())
        if other is not None:
            await client.delete(other)
        await client.aclose()
    except Exception:  # noqa: BLE001 - the heartbeat is a signal, not the work
        logger.warning("launch relay: heartbeat write failed", exc_info=True)


async def reconcile_launch_events_once(batch_size: int) -> None:
    """Run one reconciliation pass in its own session and log what it moved."""
    async with AsyncSessionLocal() as session:
        store = SqlAlchemyLaunchRelayStore(session)
        reconcile = ReconcileLaunchEvents(store, RelayLaunchEvents(store, publish_launch_event))
        try:
            outcome = await reconcile(RelayLaunchEventsInput(batch_size=batch_size))
        except Exception:
            await session.rollback()
            await _stamp(RELAY_LAST_ERROR_KEY)
            raise

    await _stamp(RELAY_LAST_SUCCESS_KEY, other=RELAY_LAST_ERROR_KEY)

    if outcome.released or outcome.relayed.claimed:
        logger.info(
            "launch relay: released=%d claimed=%d delivered=%d retried=%d exhausted=%d",
            outcome.released,
            outcome.relayed.claimed,
            outcome.relayed.delivered,
            outcome.relayed.retried,
            outcome.relayed.exhausted,
        )
