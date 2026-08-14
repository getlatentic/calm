"""One launch-relay pass, run by ``ptt-relay.service`` on a systemd timer.

Deliberately not a Celery task. The tick would otherwise queue behind generations on the
worker pool, so dispatch would stall exactly when the system is busiest.

Imports stay thin on purpose: this runs every ten seconds, so anything pulled in here — the
FastAPI app, the Celery app, an LLM SDK — is paid 8,640 times a day.
"""

from __future__ import annotations

import asyncio
import logging
import os
import sys

DEFAULT_BATCH_SIZE = 50


def _batch_size() -> int:
    """Tunable in production without a redeploy."""
    return int(os.getenv("LAUNCH_RELAY_BATCH_SIZE", DEFAULT_BATCH_SIZE))


async def _tick() -> None:
    """One pass, then dispose the pool inside the loop that opened it.

    Leaving it to interpreter shutdown raises "Event loop is closed" from the connection
    finalizers, which systemd would record as a failed unit on every tick.
    """
    import app.db.metadata  # noqa: F401  (registers every ORM model; mappers need them all)
    from app.db.session import engine
    from app.domains.experiments.infrastructure.launch_relay_wiring import (
        reconcile_launch_events_once,
    )

    try:
        await reconcile_launch_events_once(_batch_size())
    finally:
        await engine.dispose()


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
    asyncio.run(_tick())
    return 0


if __name__ == "__main__":
    sys.exit(main())
