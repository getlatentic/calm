"""The agent of a lesson chat on OpenCode: every content tool, one agent for the whole chat.

Unlike the writer, it is not handed a draft. It opens drafts itself, for any material of the
lesson, through the relay to the content server, which calls as the app inside the chat.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import dataclass

from calm.engine.loop import WriterStoppedError
from calm.generation_log import GenerationLog
from calm.json_types import JsonObject
from mcp import Client

from app.domains.content_engine.infrastructure.harness.lesson_brief import (
    CHECK_PREFIX,
    LESSON_PROMPT,
    LESSON_TOOLS,
    as_named_by,
)
from app.domains.content_engine.infrastructure.harness.opencode import (
    Recorded,
    reply_failure,
    reply_text,
)
from app.domains.content_engine.infrastructure.harness.opencode_agent_session import AgentSession
from app.domains.content_engine.infrastructure.harness.opencode_feed import TOOL_PREFIX
from app.domains.content_engine.infrastructure.harness.opencode_home import home_of
from app.domains.content_engine.infrastructure.harness.opencode_server import Agent, served
from app.domains.content_engine.infrastructure.harness.opencode_session import Model
from app.domains.content_engine.infrastructure.harness.relay import relayed

#: Model calls one message may take: a draft is one call per part, and a message may make several.
STEPS = 150


class OpenCodeLessonAgent(Recorded):
    role = "lesson_agent"

    def __init__(
        self, model: Model, log: GenerationLog | None = None, *, temperature: float | None = None
    ) -> None:
        super().__init__(model, log)
        self._temperature = temperature

    @asynccontextmanager
    async def keep(self, client: Client, *, key: str) -> AsyncGenerator[KeptLessonAgent]:
        """One agent for the chat; OpenCode keeps its history under ``key``, so it carries on."""
        offered = {tool.name for tool in (await client.list_tools()).tools}
        checks = sorted(name for name in offered if name.startswith(CHECK_PREFIX))
        allowed = tuple(f"{TOOL_PREFIX}{tool}" for tool in (*LESSON_TOOLS, *checks))
        agent = Agent(as_named_by(LESSON_PROMPT, TOOL_PREFIX), STEPS, allowed, self._temperature)
        async with relayed(client) as relay:
            mcp: JsonObject = {
                "type": "remote",
                "url": relay.url,
                "headers": {"Authorization": "Bearer {env:ENGINE_RELAY_TOKEN}"},
                "enabled": True,
            }
            token = {"ENGINE_RELAY_TOKEN": relay.token}
            async with served(self._model, agent, mcp=mcp, env=token, kept=home_of(key)) as session:
                yield KeptLessonAgent(self, session)


@dataclass
class KeptLessonAgent:
    """One lesson agent, kept for the messages of a chat."""

    owner: OpenCodeLessonAgent
    session: AgentSession

    async def say(self, text: str) -> str:
        """Send a message; answers what the agent said last."""
        reply, steps = await self.session.run(as_named_by(text, TOOL_PREFIX), report=True)
        await self.owner.record(steps)
        if reply_failure(reply):
            raise WriterStoppedError(f"the agent stopped: {reply_failure(reply)}")
        return reply_text(reply)

    async def stop(self) -> None:
        await self.session.abort()
