"""Drafting from files: the types plugin folders add, and one lesson's plan and note.

A run from files has no catalogue and no lesson in a database. The types are those of the
plugins it is given, and the built-in types those plugins implement; the lesson is a plan file
and, when there is one, the lesson note written for it.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import replace

from calm.drafts.draft import DraftError
from calm.engine.drafting.planning import PlanLesson, PlanRecord
from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.plugins.content_types import ContentTypeDefinition, Level, built_in_types
from calm.plugins.plugin import Plugin
from calm.specification.specification import ContentSpecification
from calm.specification.types import ArtefactScope
from calm.versions import VersionHistory

_SCOPE = {Level.CLASS: ArtefactScope.CLASS_LEVEL, Level.LEARNER: ArtefactScope.LEARNER_LEVEL}


class PluginTypes:
    """The types of ``plugins``, each written to the spec of the plugin that adds or implements it.

    A plugin that implements a built-in type is given that type's kind, as installing it does.
    """

    def __init__(self, plugins: Sequence[Plugin]) -> None:
        built_in = {definition.slug: definition for definition in built_in_types()}
        self._plugins: list[tuple[ContentTypeDefinition, Plugin]] = []
        for plugin in plugins:
            definition = plugin.definition or built_in.get(plugin.slug)
            if definition is None:
                raise DraftError(f"plugin {plugin.name} implements {plugin.slug}, which is no type")
            spec = replace(plugin.spec, kind=definition.kind)
            self._plugins.append((definition, replace(plugin, spec=spec)))

    async def type(self, slug: str) -> ContentTypeDefinition:
        for definition, _ in self._plugins:
            if definition.slug == slug:
                return definition
        raise DraftError(f"there is no content type {slug!r}: no plugin given adds it")

    async def retired(self, slug: str) -> bool:
        return False

    async def drafting_spec(
        self, slug: str, level: Level, generator: str | None
    ) -> ContentSpecification:
        return self._plugin(slug, level, generator).spec

    async def revision(self, slug: str, revision: int) -> ContentSpecification:
        return self._at(slug, revision).spec

    async def current(self, slug: str) -> ContentSpecification | None:
        try:
            return self._plugin(slug, Level.CLASS, None).spec
        except DraftError:
            return None

    async def skills_for_writer(self, spec: ContentSpecification) -> list[JsonObject]:
        plugin = next((p for _, p in self._plugins if p.spec is spec), None)
        return [skill.for_writer() for skill in plugin.skills] if plugin is not None else []

    async def provenance(self, definition: ContentTypeDefinition, revision: int) -> JsonObject:
        plugin = self._at(definition.slug, revision)
        return {
            "harness": "engine",
            "schema": "spec",
            "ref": plugin.name,
            "spec_revision": revision,
        }

    async def drafted_by_engine(self, definition: ContentTypeDefinition) -> bool:
        return any(d.slug == definition.slug for d, _ in self._plugins)

    def _at(self, slug: str, revision: int) -> Plugin:
        for definition, plugin in self._plugins:
            if definition.slug == slug and plugin.spec.revision == revision:
                return plugin
        raise DraftError(f"{slug} has no spec at revision {revision}")

    def _plugin(self, slug: str, level: Level, generator: str | None) -> Plugin:
        for definition, plugin in self._plugins:
            named = generator is None or plugin.name == generator
            if definition.slug == slug and named and _SCOPE[level] in plugin.spec.levels:
                return plugin
        who = f" named {generator!r}" if generator else ""
        raise DraftError(f"no plugin{who} writes {slug} at {level.value} level")


class PlanLessons:
    """One lesson: its plan, under ``plan_version_id``, and the lesson note written for it."""

    def __init__(
        self,
        plan: SessionPlanView,
        note: Mapping[str, str] | None = None,
        plan_version_id: str = "plan",
    ) -> None:
        self.plan_version_id = plan_version_id
        self._plan = plan
        self._note = dict(note or {})

    async def plan(self, plan_version_id: str) -> SessionPlanView | None:
        return self._plan if plan_version_id == self.plan_version_id else None

    async def note_sections(self, plan_version_id: str) -> dict[str, str]:
        return dict(self._note) if plan_version_id == self.plan_version_id else {}

    async def concluded(self, plan_version_id: str) -> bool:
        return False

    async def same_plan(self, plan_version_id: str, other: str) -> bool:
        return plan_version_id == other

    async def current_plan_version(self, session_id: str) -> str | None:
        return None


class NoLessonPeriods:
    """A run from files has a plan already; a plan is drafted with ``calm plan``."""

    async def lesson(self, session_id: str) -> PlanLesson | None:
        return None

    async def current(self, plan_id: str) -> PlanRecord | None:
        return None

    async def at_version(self, plan_id: str, number: int) -> PlanRecord | None:
        return None

    async def history(self, plan_id: str) -> VersionHistory | None:
        return None

    async def issues(self, session_id: str, content: JsonObject, *, strict: bool) -> JsonObject:
        raise DraftError("a lesson plan is drafted with calm plan, not from a plan")

    async def save(
        self,
        session_id: str,
        content: JsonObject,
        author: str | None,
        *,
        source_type: str,
        generator: JsonObject,
        made_in: str | None = None,
    ) -> str:
        raise DraftError("a lesson plan is drafted with calm plan, not from a plan")

    async def revise(
        self,
        plan_id: str,
        session_id: str,
        content: JsonObject,
        *,
        generator: JsonObject,
        based_on: int | None = None,
        made_in: str | None = None,
    ) -> str:
        raise DraftError("a lesson plan is drafted with calm plan, not from a plan")
