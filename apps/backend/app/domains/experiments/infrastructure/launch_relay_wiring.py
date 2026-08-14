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

logger = logging.getLogger(__name__)


async def reconcile_launch_events_once(batch_size: int) -> None:
    """Run one reconciliation pass in its own session and log what it moved."""
    async with AsyncSessionLocal() as session:
        store = SqlAlchemyLaunchRelayStore(session)
        reconcile = ReconcileLaunchEvents(store, RelayLaunchEvents(store, publish_launch_event))
        try:
            outcome = await reconcile(RelayLaunchEventsInput(batch_size=batch_size))
        except Exception:
            await session.rollback()
            raise

    if outcome.released or outcome.relayed.claimed:
        logger.info(
            "launch relay: released=%d claimed=%d delivered=%d retried=%d exhausted=%d",
            outcome.released,
            outcome.relayed.claimed,
            outcome.relayed.delivered,
            outcome.relayed.retried,
            outcome.relayed.exhausted,
        )
