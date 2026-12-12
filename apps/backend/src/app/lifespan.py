"""What the API does as it starts and stops."""

from __future__ import annotations

import asyncio
import contextlib
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import CONFIG
from app.db.default_school import ensure_default_school
from app.db.session import AsyncSessionLocal, close_engines
from app.domains.content.infrastructure.wiring import (
    CHAT_FEED,
    COMMENT_DESK,
    LESSON_DESK,
    LIVE_CONVERSATIONS,
)
from app.domains.content_engine.infrastructure.harness.opencode_home import prune
from app.infra.jobs.claims import JobClaims, this_runner
from app.infra.jobs.runner import Runner


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
    """Make sure the default school exists, then run queued jobs and MCP sessions until it stops.

    Agents kept for threads not used in a month are removed as it starts, and each chat turn the
    last stop cut off is ended, so its chat does not show it as working. Once the MCP sessions
    run, the desks resume the messages that were waiting when it last stopped.

    The runner claims each job and runs it in a process of its own, so requests are served
    while a long generation runs.

    On the way out every step runs, even when one before it fails, in the reverse of the order
    they were set up: the MCP sessions; the desks stop taking messages; live conversations close,
    giving a turn under way its grace so its desk records it; the desks close; the job runner
    stops; and last the database pools close, on the loop that opened them.
    """
    async with contextlib.AsyncExitStack() as stopping:
        stopping.push_async_callback(close_engines)
        async with AsyncSessionLocal() as db:
            await ensure_default_school(session=db)
        await asyncio.to_thread(prune)
        await CHAT_FEED.end_cut_off_turns()
        claims = JobClaims(
            AsyncSessionLocal, runner=this_runner(), lease_seconds=CONFIG.jobs.lease_seconds
        )
        runner = Runner(claims, CONFIG.jobs)
        running = asyncio.create_task(runner.run())
        stopping.push_async_callback(_stop, runner, running)
        stopping.push_async_callback(_close_desks)
        stopping.push_async_callback(LIVE_CONVERSATIONS.close_all)
        for desk in (COMMENT_DESK, LESSON_DESK):
            stopping.callback(desk.stop_taking)
        await stopping.enter_async_context(app.state.content_mcp.session_manager.run())
        for desk in (COMMENT_DESK, LESSON_DESK):
            await desk.resume()
        yield


async def _close_desks() -> None:
    """Close both desks together, so their waits overlap."""
    closed = await asyncio.gather(COMMENT_DESK.close(), LESSON_DESK.close(), return_exceptions=True)
    for outcome in closed:
        if isinstance(outcome, BaseException):
            raise outcome


async def _stop(runner: Runner, running: asyncio.Task[None]) -> None:
    runner.stop()
    await running
