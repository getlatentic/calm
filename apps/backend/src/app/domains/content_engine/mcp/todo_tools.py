"""The tool a chat's agent writes the chat's to-do list with: what it could not do in its turn."""

from __future__ import annotations

from collections.abc import Callable, Generator
from contextlib import contextmanager

from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ToolError

from app.domains.content_engine.application.chat_todo import clean_todo
from app.domains.content_engine.infrastructure.chat_todo_store import write_todo
from app.domains.content_engine.mcp.caller import caller
from app.domains.content_engine.mcp.refusals import Sessions
from app.domains.content_engine.mcp.views import Payload

#: The chats whose agent called set_todo in the turn now being taken.
_WRITTEN: set[str] = set()


@contextmanager
def watching_todo(chat_id: str) -> Generator[Callable[[], bool]]:
    """For one turn of a chat: whether its agent has called set_todo yet."""
    _WRITTEN.discard(chat_id)
    try:
        yield lambda: chat_id in _WRITTEN
    finally:
        _WRITTEN.discard(chat_id)


def add_todo_tools(server: MCPServer, sessions: Sessions) -> None:
    @server.tool()
    async def set_todo(items: list[str], ctx: Context) -> Payload:
        """Write down what she asked for in this chat that is not done yet, so a later turn does it.

        It replaces the whole list: call it with everything still waiting, one item for each ask
        in her words, and with an empty list once nothing is.
        """
        kept = clean_todo(items)
        if items and not kept:
            raise ToolError("the list was not changed: each item is one ask, as a line of words")
        async with sessions() as db:
            chat_id = (await caller(db, ctx.headers)).chat_id
            if chat_id is None:
                raise ToolError("set_todo keeps a chat's list; this call is not in a chat")
            await write_todo(db, chat_id, kept)
            await db.commit()
        _WRITTEN.add(chat_id)
        return {"to_do": kept or "empty: nothing is waiting"}
