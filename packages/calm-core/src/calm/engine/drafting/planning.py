"""The lesson-plan side a plan draft is saved through, as the port its adapter implements."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol

from calm.json_types import JsonObject
from calm.versions import VersionHistory


@dataclass(frozen=True)
class PlanLesson:
    """A lesson period, as a writer of its plan needs it."""

    session_id: str
    #: Subject, grade, term, week, topic, subtopic and the lesson's length in minutes.
    facts: JsonObject
    #: The curriculum objectives a lesson objective maps to, with their IDs.
    curriculum_objectives: list[JsonObject]
    #: The curriculum's notes for the lesson and the textbook records its objectives link to.
    grounding: JsonObject = field(default_factory=dict)


@dataclass(frozen=True)
class PlanRecord:
    """A lesson's plan as it stands, split into the parts a draft of it is written in."""

    plan_id: str
    #: The lesson period the plan is for.
    session_id: str
    #: The version the plan is at now.
    version_id: str
    #: The lesson's own part, and each curriculum objective's part by its ID.
    lesson: JsonObject
    sections: dict[str, JsonObject]
    #: Its lesson's study has concluded, so it can be read and never changed.
    concluded: bool = False


class PlanRefusedError(ValueError):
    """The plan cannot be saved yet; ``issues`` says why, by check."""

    def __init__(self, issues: JsonObject) -> None:
        super().__init__(str(issues))
        self.issues = issues


class Planning(Protocol):
    """The lesson, the checks a plan must pass, and saving it as the teacher's plan."""

    async def lesson(self, session_id: str) -> PlanLesson | None: ...

    async def current(self, plan_id: str) -> PlanRecord | None:
        """The plan as it stands, to reopen it as a draft."""
        ...

    async def at_version(self, plan_id: str, number: int) -> PlanRecord | None:
        """The plan as it was at one version; none when it has no such version."""
        ...

    async def history(self, plan_id: str) -> VersionHistory | None:
        """Every version of the plan and the approved one; none when there is no plan."""
        ...

    async def issues(self, session_id: str, content: JsonObject, *, strict: bool) -> JsonObject:
        """What stops ``content`` being saved as the lesson's plan; empty when nothing does.

        A plan the app writes is ``strict``ly held to the lesson-plan spec's requirements; a
        teacher's own document is saved as it is.
        """
        ...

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
        """Save ``content`` as a new draft plan version of ``source_type``, made by ``generator``.

        ``made_in`` is the chat it was made in, if one. Returns its ID.
        """
        ...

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
        """Save ``content`` as a draft version of the plan made from version ``based_on``.

        ``made_in`` is the chat whose message made it. Returns its ID.
        """
        ...
