"""A lesson chat driven over the app's own HTTP API, as the teacher's page drives it."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator

import httpx

from scripts.benchmark.runs import TURN_ENDS


async def new_chat(http: httpx.AsyncClient, lesson_id: str) -> str:
    created = await http.post(f"/lessons/{lesson_id}/chats", json={})
    created.raise_for_status()
    return str(created.json()["chat_id"])


async def ask(http: httpx.AsyncClient, lesson_id: str, chat_id: str, text: str) -> None:
    sent = await http.post(f"/lessons/{lesson_id}/chats/{chat_id}/messages", json={"text": text})
    sent.raise_for_status()


async def stop(http: httpx.AsyncClient, lesson_id: str, chat_id: str) -> None:
    stopped = await http.post(f"/lessons/{lesson_id}/chats/{chat_id}/stop")
    stopped.raise_for_status()


async def _kinds(http: httpx.AsyncClient, lesson_id: str, chat_id: str) -> AsyncIterator[str]:
    """The kind of each event the chat streams, from its first."""
    path = f"/lessons/{lesson_id}/chats/{chat_id}/events"
    async with http.stream("GET", path, params={"after": 0}, timeout=None) as frames:
        frames.raise_for_status()
        async for line in frames.aiter_lines():
            if line.startswith("event: "):
                yield line.removeprefix("event: ").strip()


async def turn_ended(http: httpx.AsyncClient, lesson_id: str, chat_id: str, seconds: float) -> bool:
    """Whether the chat's turn ended within ``seconds``; one that did not is stopped."""
    try:
        async with asyncio.timeout(seconds):
            async for kind in _kinds(http, lesson_id, chat_id):
                if kind in TURN_ENDS:
                    return True
    except TimeoutError:
        await stop(http, lesson_id, chat_id)
        return False
    return False


def client(base_url: str, token: str) -> httpx.AsyncClient:
    headers = {"Authorization": f"Bearer {token}"}
    return httpx.AsyncClient(base_url=base_url, headers=headers, timeout=60)
