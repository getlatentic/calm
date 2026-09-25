"""Refusals as MCP errors, and the database sessions each call opens."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from typing import TypeVar

from mcp.server.mcpserver.exceptions import ToolError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.errors import ContentError
from app.domains.content_engine.domain.draft import DraftError
from app.domains.content_engine.mcp.caller import PermissionRefusedError

T = TypeVar("T")

#: Opens a database session for one tool call or resource read.
Sessions = Callable[[], AbstractAsyncContextManager[AsyncSession]]


async def refusing(call: Awaitable[T], raising: type[Exception] = ToolError) -> T:
    """Turn a refusal into an error the client reads: a tool's, or a resource's."""
    try:
        return await call
    except (DraftError, PermissionRefusedError) as error:
        raise raising(str(error)) from error
    except ContentError as error:
        raise raising(error.detail) from error
