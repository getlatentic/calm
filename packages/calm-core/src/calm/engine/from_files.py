"""The engine's server for a run from files: plugins, one lesson, and drafts in memory.

Everything the engine reads and writes is in this process. The types are the plugins'; the
lesson is a plan and its note; drafts and the content they are saved as are kept in memory.
A tool a plugin names on its own server is answered by the servers of the installed materials,
and every finished draft is saved as content, since there is no app to save it elsewhere.
"""

from __future__ import annotations

from collections.abc import AsyncIterator, Callable, Mapping, Sequence
from contextlib import asynccontextmanager
from dataclasses import dataclass

from mcp.server import MCPServer
from mcp.server.mcpserver import Context

from calm.engine.drafting.content_destination import ContentDestination
from calm.engine.drafting.drawings import TexDrawings
from calm.engine.drafting.files import NoLessonPeriods, PlanLessons, PluginTypes
from calm.engine.drafting.lesson_context import LessonContext
from calm.engine.drafting.memory import InMemoryContentStore, InMemoryDraftStore
from calm.engine.drafting.plugin_tools import plugin_tool_additions, plugin_tool_check
from calm.engine.drafting.service import DraftingService
from calm.engine.server import Desk, add_content_resource, add_draft_tools
from calm.engine.tool_calls import LocalTools
from calm.engine.tools import Source, mounted
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.plugins.plugin import Plugin
from calm.specification.mcp_refs import McpServerRef

#: Who a run from files starts its drafts as.
RUNNER = "calm"


@dataclass(frozen=True)
class FilesRun:
    """The server a writer fills its draft through, and what the run keeps."""

    server: Callable[[], MCPServer]
    #: The content each finished draft was saved as.
    content: InMemoryContentStore
    #: The plugin tools the run called, and those no installed server has.
    tools: LocalTools
    types: PluginTypes
    plan_version_id: str

    @asynccontextmanager
    async def externals(self, type_slug: str) -> AsyncIterator[list[Source]]:
        """The external servers the type's spec lists for its writer, connected for one run."""
        spec = await self.types.current(type_slug)
        refs: Sequence[McpServerRef] = spec.mcp if spec is not None else ()
        async with mounted(refs) as sources:
            yield sources


def run_from_files(
    plugins: Sequence[Plugin],
    plan: SessionPlanView,
    note: Mapping[str, str],
    servers: Sequence[Callable[[], MCPServer]],
) -> FilesRun:
    """The run over ``plugins`` and the lesson; ``servers`` answer the plugins' own tools."""
    types, content, tools = PluginTypes(plugins), InMemoryContentStore(), LocalTools(servers)
    lessons = PlanLessons(plan, note)
    context = LessonContext(lessons)
    as_content = ContentDestination(content, plugin_tool_additions(context, tools.call))
    drafting = DraftingService(
        catalogue=types,
        drafts=InMemoryDraftStore(),
        lessons=lessons,
        planning=NoLessonPeriods(),
        content=content,
        as_content=as_content,
        saved_by=lambda ref, tool: as_content,
        scripted_check=plugin_tool_check(types, context, tools.call),
        drawings=TexDrawings(),
    )

    @asynccontextmanager
    async def desks(ctx: Context) -> AsyncIterator[Desk]:
        yield Desk(drafting, RUNNER)

    def server() -> MCPServer:
        built = MCPServer("calm")
        add_draft_tools(built, desks)
        add_content_resource(built, content)
        return built

    return FilesRun(server, content, tools, types, lessons.plan_version_id)
