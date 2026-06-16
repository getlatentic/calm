"""Run async task bodies inside the Celery worker without leaking DB connections.

Celery invokes each task through its own ``asyncio.run`` — a brand-new event
loop per task. The module-level async ``engine`` (``app.db.session``) pools
aiomysql connections, and a pooled connection is bound to the loop that opened
it. Reused on a later task's loop it raises ``RuntimeError: got Future attached
to a different loop`` on the very first statement — which escapes before the
task body can mark its row ``failed`` and strands the work in ``queued``
(diagnosed 2026-06-16: every conditioned-execution dispatch was a coin-flip).

``run_in_worker`` disposes the pool inside the task's own loop, so no connection
ever outlives the loop that owns it: each task starts with an empty pool, opens
its connections on the current loop, and closes them before the loop ends. The
reconnect cost is negligible for these slow, LLM-bound jobs, and it is the one
place every worker entrypoint must funnel through to stay loop-safe.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable

from app.db.session import engine


def run_in_worker(coro: Awaitable[None]) -> None:
    """Run ``coro`` in a fresh event loop, then dispose the async engine pool."""

    async def _runner() -> None:
        try:
            await coro
        finally:
            await engine.dispose()

    asyncio.run(_runner())
