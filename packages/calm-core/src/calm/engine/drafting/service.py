"""Start, fill, read and submit drafts: the use cases behind the MCP tools.

Every type is drafted the same way: one checked part per unit, then submitted. A type differs
only in what it is made from, the schema of each part, and where the finished draft is
saved: by the saving tool its spec names, else as content. Every refusal is a ``DraftError``
whose message tells the writer what to do instead, because the writer is often a model that
can act on it.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, replace

from calm.drafts.draft import Draft, DraftError, parts_of
from calm.drafts.lesson import (
    LESSON_UNIT_ID,
    LessonFrame,
    LessonUnit,
    LessonUnitsError,
    lesson_material,
    lesson_units,
)
from calm.drafts.locate import Place, locate
from calm.engine.drafting.content_destination import Check
from calm.engine.drafting.planning import Planning
from calm.engine.drafting.ports import (
    ContentStore,
    ContentTypes,
    Destination,
    DraftStore,
    Drawings,
    Learners,
    Lessons,
    StoredContent,
)
from calm.engine.drafting.view import DraftView
from calm.json_types import JsonObject
from calm.plugins.content_types import ContentTypeDefinition, Engine, Level
from calm.specification.mcp_refs import McpServerRef
from calm.specification.specification import ContentSpecification
from calm.text.readers import reader_for
from calm.versions import MustChoose, NoSuchVersion, VersionHistory, base_for_turn

#: Where a draft goes when its spec names a saving tool: that tool of that server.
SavedBy = Callable[[McpServerRef, str], Destination]


@dataclass(frozen=True)
class LessonRef:
    """What a draft is made from: a frozen plan version, or a lesson period."""

    plan_version_id: str | None = None
    session_id: str | None = None
    #: The learner whose copy of the lesson's content it is, for content made for one learner.
    student_id: str | None = None


@dataclass(frozen=True)
class Revising:
    """Content a draft revises: its spec revision, its parts, and the version they are."""

    spec_revision: int | None
    parts: dict[str, JsonObject]
    based_on: int | None = None


def _base(
    history: VersionHistory | None, asked: int | None, made_in: str | None, content_id: str
) -> int | None:
    """The version a revision builds on, by ``base_for_turn``; none for content with no versions.

    When an approved version has newer drafts and nothing says which, the teacher chooses.
    """
    if history is None or not history.versions:
        return asked
    choice = base_for_turn(history, asked=asked, chat_id=made_in)
    if isinstance(choice, NoSuchVersion):
        raise DraftError(f"{content_id} has no version {choice.number}")
    if isinstance(choice, MustChoose):
        drafts = ", ".join(str(number) for number in choice.drafts)
        raise DraftError(
            f"{content_id} has approved version {choice.approved} and newer drafts {drafts}: "
            "the teacher chooses which to change. Call choose_version with this content_id, "
            "and start the draft again with the base_version she picks."
        )
    return choice.number


@dataclass(frozen=True)
class DraftPreview:
    draft: Draft
    #: What the draft would save as so far.
    content: JsonObject
    issues: list[str]

    def status(self) -> str:
        missing = self.draft.missing()
        if missing:
            return f"missing {', '.join(missing)}"
        return "has issues" if self.issues else "ready to submit"


class DraftingService:
    def __init__(
        self,
        *,
        catalogue: ContentTypes,
        drafts: DraftStore,
        lessons: Lessons,
        planning: Planning,
        content: ContentStore,
        as_content: Destination,
        saved_by: SavedBy,
        drawings: Drawings,
        learners: Learners | None = None,
        scripted_check: Check | None = None,
    ) -> None:
        """Store each draft by the saving tool its spec names, else as content.

        ``saved_by`` makes the destination for a saving tool, and ``as_content`` stores the
        draft of an engine type whose spec names none. ``learners`` says what the writer may
        read about one learner. ``scripted_check`` finds the faults the draft's plugin has tools
        for, whatever the type.
        """
        self._catalogue = catalogue
        self._drafts = drafts
        self._lessons = lessons
        self._planning = planning
        self._content = content
        self._as_content = as_content
        self._saved_by = saved_by
        self._drawings = drawings
        self._learners = learners
        self._scripted_check = scripted_check

    async def start(
        self,
        *,
        type: str,
        lesson: LessonRef,
        created_by: str,
        author: str | None = None,
        source: str = "",
        content_id: str | None = None,
        generator: str | None = None,
        base_version: int | None = None,
        made_in: str | None = None,
    ) -> DraftView:
        """Open a draft of ``type`` for the lesson, or of existing content to revise it.

        ``generator`` names the generator to write with when it is not the type's default.
        ``base_version`` is the version of ``content_id`` to revise; without it the approved
        version is revised, or the latest while none is approved, and an approved version with
        newer drafts is refused so the teacher chooses. ``made_in`` is the chat it is opened in.
        """
        definition = await self._draftable(type)
        lesson = await self._with_current_plan(definition, lesson)
        self._refuse_wrong_lesson(definition, lesson)
        self._refuse_wrong_learner(definition, lesson, content_id)
        frame = await self._open_frame(lesson)
        revising = await self._revising(definition, lesson, content_id, base_version, made_in)
        spec = await self._spec(
            definition,
            revising.spec_revision if revising else None,
            _level_of(lesson),
            generator,
        )
        try:
            units = lesson_units(frame, spec)
        except LessonUnitsError as error:
            raise DraftError(str(error)) from error
        if spec.unit is None:
            raise DraftError(f"{spec.kind} has no part schema, so it is not drafted")
        await self._destination(definition, spec, _level_of(lesson))
        if lesson.student_id is not None and lesson.plan_version_id is not None:
            units = await self._adaptable_units(units, lesson.plan_version_id, lesson.student_id)
        draft = Draft(
            draft_id=self._drafts.new_id(),
            type=definition.slug,
            kind=definition.kind,
            spec_revision=spec.revision,
            plan_version_id=lesson.plan_version_id,
            session_id=lesson.session_id,
            unit=spec.unit,
            units=units,
            source=source.strip(),
            saved_as=content_id,
            created_by=created_by,
            author=author,
            student_id=lesson.student_id,
            based_on=revising.based_on if revising else None,
            made_in=made_in,
        )
        if revising is not None:
            known = set(draft.unit_ids())
            draft.parts = {k: v for k, v in revising.parts.items() if k in known}
        await self._drafts.add(draft)
        await self._drafts.commit()
        return await self._view(draft, spec, frame)

    async def put(
        self,
        *,
        draft_id: str,
        unit_id: str,
        part: object,
        replace: bool,
        by: str,
    ) -> JsonObject:
        """Add a unit's part, or replace it. Returns it as stored, with what is left to do."""
        draft = await self._own_draft(draft_id, by, for_update=True)
        spec = await self._draft_spec(draft)
        frame = await self._frame(_ref(draft))
        stored = draft.put(unit_id, part, spec, replace=replace, formulas=frame.formulas)
        await self._drafts.save(draft)
        await self._drafts.commit()
        return {
            "unit_id": unit_id,
            "part": stored,
            "missing": [*draft.missing()],
            "issues": [*await self._issues(draft)],
        }

    async def read(self, *, draft_id: str, by: str) -> DraftView:
        draft = await self._own_draft(draft_id, by, for_update=False)
        spec = await self._draft_spec(draft)
        return await self._view(draft, spec, await self._frame(_ref(draft)))

    async def locate(self, *, draft_id: str, text: str, by: str) -> list[Place]:
        """Where text the teacher selected is in the draft: the unit and field of each place."""
        draft = await self._own_draft(draft_id, by, for_update=False)
        return [
            replace(place, path=draft.shown_path(place.unit_id, place.path))
            for place in locate(draft.parts, text)
        ]

    async def preview(self, *, draft_id: str, by: str) -> DraftPreview:
        """What the draft would save as from the parts written so far, and what stops it."""
        draft = await self._own_draft(draft_id, by, for_update=False)
        content = await (await self._destination_of(draft)).preview(draft)
        return DraftPreview(draft, content, await self._issues(draft))

    async def submit(self, *, draft_id: str, by: str) -> str:
        """Save the finished draft for the teacher's review. Returns what it is saved as."""
        draft = await self._own_draft(draft_id, by, for_update=True)
        await self._open_frame(_ref(draft))
        draft.refuse_if_incomplete()
        issues = await self._issues(draft)
        if issues:
            raise DraftError("fix these first: " + "; ".join(issues))
        destination = await self._destination_of(draft)
        spec = await self._draft_spec(draft)
        generator = await self._catalogue.provenance(
            await self._draftable(draft.type), spec.revision
        )
        draft.submitted(await destination.save(draft, spec, generator))
        await self._drafts.save(draft)
        await self._drafts.commit()
        if draft.saved_as is None:
            raise DraftError("the draft was submitted but nothing was saved")
        return draft.saved_as

    async def _adaptable_units(
        self, units: tuple[LessonUnit, ...], plan_version_id: str, student_id: str
    ) -> tuple[LessonUnit, ...]:
        """The units the learner's marked work is enough to adapt; the rest stay as they are."""
        if self._learners is None:
            raise RuntimeError("adapting to a learner needs the learners reader")
        adapted = set(await self._learners.adapted(plan_version_id, student_id))
        kept = tuple(unit for unit in units if unit.unit_id in adapted)
        if not kept:
            raise DraftError("no objective has enough marked work from this learner to adapt")
        return kept

    async def learner(self, *, draft_id: str, by: str) -> JsonObject:
        """What the writer may read about the learner a draft adapts the content to."""
        draft = await self._own_draft(draft_id, by, for_update=False)
        if draft.student_id is None or draft.plan_version_id is None or self._learners is None:
            raise DraftError("this draft is not made for one learner")
        return await self._learners.context(draft.plan_version_id, draft.student_id)

    async def lesson(self, plan_version_id: str) -> JsonObject:
        """What a writer may read about a planned lesson."""
        plan = await self._lessons.plan(plan_version_id)
        if plan is None:
            raise DraftError(f"there is no plan version {plan_version_id!r}")
        note = await self._lessons.note_sections(plan_version_id)
        return lesson_material(plan, note)

    async def lesson_period(self, session_id: str) -> JsonObject:
        """What a writer may read about a lesson period that has no plan yet."""
        lesson = await self._planning.lesson(session_id)
        if lesson is None:
            raise DraftError(f"there is no lesson {session_id!r}")
        return {
            **lesson.facts,
            "curriculum_objectives": [*lesson.curriculum_objectives],
            **lesson.grounding,
        }

    async def _issues(self, draft: Draft) -> list[str]:
        """What stops a finished draft being saved.

        Drawings that will not draw, then the faults its plugin's check tools find.
        """
        if draft.missing():
            return []
        spec = await self._draft_spec(draft)
        drawings = await self._drawing_issues(draft, spec)
        scripted = await self._scripted_check(draft) if self._scripted_check else []
        return [*drawings, *scripted]

    async def _drawing_issues(self, draft: Draft, spec: ContentSpecification) -> list[str]:
        found: list[str] = []
        for unit, part in draft.written():
            for path, source in spec.schema_for(unit.unit).drawings(part):
                if problem := await self._drawings.problem(source):
                    at = draft.shown_path(unit.unit_id, path)
                    found.append(f"the {unit.unit_id} part, at {at}: it does not draw: {problem}")
        return found

    async def _view(
        self, draft: Draft, spec: ContentSpecification, frame: LessonFrame
    ) -> DraftView:
        brief: JsonObject = spec.brief(reader_for(frame.grade)).model_dump()
        skills = await self._catalogue.skills_for_writer(spec)
        if skills:
            brief["skills"] = [*skills]
        return DraftView(draft, spec, brief, await self._issues(draft))

    async def _draftable(self, slug: str) -> ContentTypeDefinition:
        definition = await self._catalogue.type(slug)
        if await self._catalogue.retired(slug):
            raise DraftError(f"the plugin that added {slug!r} has been removed")
        return definition

    async def drafts(self, definition: ContentTypeDefinition) -> bool:
        """Whether a new draft of the type can be started with these tools now.

        Its default generator must be the engine's, since a native pipeline default makes the
        type's content itself, and a finished draft needs somewhere to be saved. A type whose
        plugin was removed is not offered.
        """
        if await self._catalogue.retired(definition.slug):
            return False
        try:
            if not await self._catalogue.drafted_by_engine(definition):
                return False
            spec = await self._spec(definition, None)
            await self._destination(definition, spec, Level.CLASS)
        except DraftError:
            return False
        return True

    async def _destination(
        self,
        definition: ContentTypeDefinition,
        spec: ContentSpecification,
        level: Level,
    ) -> Destination:
        """The saving tool the spec names; as content for an engine type's class draft.

        Where a built-in type's content is kept belongs to the type, so a draft whose spec names
        no saving tool, such as one begun before its plugin named one, is saved by the tool the
        type's current specs name.
        """
        found = spec.save_tool()
        if found is None and definition.engine is not Engine.MCP:
            found = await self._type_save_tool(definition, level)
        if found is not None:
            return self._saved_by(*found)
        if definition.engine is Engine.MCP and level is Level.CLASS:
            return self._as_content
        if level is Level.LEARNER:
            raise DraftError(f"{definition.slug} is not written for one learner")
        raise DraftError(f"{definition.slug} has a generator of its own and is not drafted")

    async def _destination_of(self, draft: Draft) -> Destination:
        definition = await self._draftable(draft.type)
        spec = await self._draft_spec(draft)
        return await self._destination(definition, spec, _level_of(_ref(draft)))

    async def _with_current_plan(
        self, definition: ContentTypeDefinition, lesson: LessonRef
    ) -> LessonRef:
        """A lesson named by its period gets its current plan, approved or a draft."""
        if (
            not definition.made_from_a_plan_version
            or lesson.plan_version_id is not None
            or lesson.session_id is None
        ):
            return lesson
        current = await self._lessons.current_plan_version(lesson.session_id)
        if current is None:
            raise DraftError(
                f"{definition.slug} is made from the lesson's plan and this lesson has no plan "
                "yet: write the lesson plan first, then this from it"
            )
        return replace(lesson, plan_version_id=current, session_id=None)

    @staticmethod
    def _refuse_wrong_lesson(definition: ContentTypeDefinition, lesson: LessonRef) -> None:
        if definition.made_from_a_plan_version and lesson.plan_version_id is None:
            raise DraftError(f"{definition.slug} is made from a plan version: give plan_version_id")
        if not definition.made_from_a_plan_version and lesson.session_id is None:
            raise DraftError(f"{definition.slug} is made from its lesson: give session_id")
        if lesson.plan_version_id is not None and lesson.session_id is not None:
            raise DraftError("give plan_version_id or session_id, not both")

    def _refuse_wrong_learner(
        self, definition: ContentTypeDefinition, lesson: LessonRef, content_id: str | None
    ) -> None:
        if lesson.student_id is None:
            return
        if self._learners is None:
            raise DraftError(f"{definition.slug} is not written for one learner")
        if lesson.plan_version_id is None or lesson.session_id is not None:
            raise DraftError("content for one learner is made from a plan version: give it")
        if content_id is not None:
            raise DraftError("content for one learner is written again, not revised, here")

    async def _spec(
        self,
        definition: ContentTypeDefinition,
        revision: int | None,
        level: Level = Level.CLASS,
        generator: str | None = None,
    ) -> ContentSpecification:
        if revision is None:
            return await self._catalogue.drafting_spec(definition.slug, level, generator)
        return await self._catalogue.revision(definition.slug, revision)

    async def _type_save_tool(
        self, definition: ContentTypeDefinition, level: Level
    ) -> tuple[McpServerRef, str] | None:
        """The saving tool the type's current specs name.

        The type's own spec for a class draft, else its default generator's at the draft's level.
        """
        if level is Level.CLASS:
            current = await self._catalogue.current(definition.slug)
            own = current.save_tool() if current is not None else None
            if own is not None:
                return own
        return (await self._spec(definition, None, level)).save_tool()

    async def _draft_spec(self, draft: Draft) -> ContentSpecification:
        return await self._spec(
            await self._draftable(draft.type), draft.spec_revision, _level_of(_ref(draft))
        )

    async def _revising(
        self,
        definition: ContentTypeDefinition,
        lesson: LessonRef,
        content_id: str | None,
        base_version: int | None,
        made_in: str | None,
    ) -> Revising | None:
        if content_id is None:
            return None
        if not definition.made_from_a_plan_version:
            return await self._revising_plan(definition, lesson, content_id, base_version, made_in)
        if lesson.plan_version_id is None:
            raise DraftError(f"a {definition.slug} draft does not revise saved content")
        base = _base(await self._content.history(content_id), base_version, made_in, content_id)
        stored = (
            await self._content.get(content_id)
            if base is None
            else await self._content.at_version(content_id, base)
        )
        if stored is None or stored.kind != definition.kind:
            raise DraftError(
                f"there is no {definition.slug} {content_id!r} to revise: content_id names a"
                f" {definition.slug} already made. To make a new one, leave content_id out."
            )
        if not await self._follows_same_plan(stored.plan_version_id, lesson.plan_version_id):
            raise DraftError(
                f"{content_id} was made from plan version {stored.plan_version_id}, which is not a"
                f" version of the same plan as {lesson.plan_version_id}"
            )
        return Revising(stored.spec_revision, _reopened(stored), base)

    async def _follows_same_plan(self, made_from: str, revising_under: str) -> bool:
        """Content is revised under the plan version it was made from, or a later one of that plan.

        Revised under a later version, the new version of the content follows that plan.
        """
        return made_from == revising_under or await self._lessons.same_plan(
            made_from, revising_under
        )

    async def _revising_plan(
        self,
        definition: ContentTypeDefinition,
        lesson: LessonRef,
        plan_id: str,
        base_version: int | None,
        made_in: str | None,
    ) -> Revising:
        """A lesson's plan at the version revised, split into the parts it is written in."""
        base = _base(await self._planning.history(plan_id), base_version, made_in, plan_id)
        record = (
            await self._planning.current(plan_id)
            if base is None
            else await self._planning.at_version(plan_id, base)
        )
        if record is None:
            raise DraftError(f"there is no {definition.slug} {plan_id!r} to revise")
        if _bare(record.session_id) != _bare(lesson.session_id):
            raise DraftError(f"{plan_id} is the plan of lesson {record.session_id}")
        if record.concluded:
            raise DraftError("the lesson's study has concluded, so its content cannot change")
        return Revising(None, {LESSON_UNIT_ID: record.lesson, **record.sections}, base)

    async def _frame(self, lesson: LessonRef) -> LessonFrame:
        if lesson.plan_version_id is not None:
            plan = await self._lessons.plan(lesson.plan_version_id)
            if plan is None:
                raise DraftError(f"there is no plan version {lesson.plan_version_id!r}")
            return LessonFrame.of_plan(plan)
        period = await self._planning.lesson(str(lesson.session_id))
        if period is None:
            raise DraftError(f"there is no lesson {lesson.session_id!r}")
        facts = period.facts
        title = str(facts.get("subtopic") or facts.get("topic") or "The lesson")
        return LessonFrame(
            title,
            str(facts.get("grade") or ""),
            period.curriculum_objectives,
            subject=str(facts.get("subject") or ""),
        )

    async def _open_frame(self, lesson: LessonRef) -> LessonFrame:
        frame = await self._frame(lesson)
        if lesson.plan_version_id is not None and await self._lessons.concluded(
            lesson.plan_version_id
        ):
            raise DraftError("the lesson's study has concluded, so its content cannot change")
        return frame

    async def _own_draft(self, draft_id: str, by: str, *, for_update: bool) -> Draft:
        draft = await self._drafts.get(draft_id, for_update=for_update)
        if draft is None or draft.created_by != by:
            raise DraftError(f"there is no draft {draft_id!r} of yours")
        return draft


def _reopened(stored: StoredContent) -> dict[str, JsonObject]:
    """The parts to reopen stored content in: those a draft wrote it in, else its sections'."""
    if stored.parts is None:
        return parts_of(stored.manifest)
    return {unit_id: part for unit_id, part in stored.parts.items() if isinstance(part, dict)}


def _bare(session_id: str | None) -> str:
    """A lesson period's ID without its dashes, so both spellings of one UUID compare equal."""
    return (session_id or "").replace("-", "").lower()


def _ref(draft: Draft) -> LessonRef:
    return LessonRef(
        plan_version_id=draft.plan_version_id,
        session_id=draft.session_id,
        student_id=draft.student_id,
    )


def _level_of(lesson: LessonRef) -> Level:
    return Level.LEARNER if lesson.student_id is not None else Level.CLASS
