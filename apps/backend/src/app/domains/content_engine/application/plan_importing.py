"""Write a lesson plan from a document: the use cases behind the plan-import tools.

The plan is one JSON document the writer rewrites or edits in place, like a file. After
every change the writer sees exactly the issues that would stop it being saved; submitting
saves it through the same path as a teacher's own plan, as a draft for the teacher to
approve.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.writing_rules import WRITING_RULES
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    SessionPlanContent,
)
from app.domains.content_engine.application.plan_import_ports import (
    PlanDrafts,
    PlanLesson,
    Planning,
    PlanRefusedError,
)
from app.domains.content_engine.domain.draft import DraftError
from app.domains.content_engine.domain.plan_draft import PlanDraft
from app.shared.json_types import JsonObject


def content_schema() -> JsonObject:
    """The JSON Schema of what a writer writes: a plan's content, without the lesson's identity.

    Fields are named as the drafting rules and their validator name them (``kc_type``, not
    the ``knowledge_type`` alias), so a writer is told one name for each field.
    """
    schema = SessionPlanContent.model_json_schema(by_alias=False)
    schema["properties"].pop("curriculum_objectives", None)
    schema["required"] = [name for name in schema["required"] if name != "curriculum_objectives"]
    return schema


@dataclass(frozen=True)
class PlanDraftView:
    draft: PlanDraft
    lesson: PlanLesson
    issues: JsonObject

    def as_json(self, *, with_brief: bool) -> JsonObject:
        view: JsonObject = {
            "draft_id": self.draft.draft_id,
            "session_id": self.draft.session_id,
            "status": self.draft.status.value,
            "plan_version_id": self.draft.plan_version_id,
            "plan": self.draft.document,
            "issues": self.issues,
            "ready": not self.issues,
        }
        if with_brief:
            view |= {
                "lesson": self.lesson.facts,
                "curriculum_objectives": self.lesson.curriculum_objectives,
                "rules": list(WRITING_RULES),
                "plan_schema": content_schema(),
                "source": self.draft.source,
            }
        return view


class PlanImportService:
    def __init__(self, *, drafts: PlanDrafts, planning: Planning) -> None:
        self._drafts = drafts
        self._planning = planning

    async def start(
        self,
        db: AsyncSession,
        *,
        session_id: str,
        source: str,
        created_by: str,
        author: str | None,
    ) -> PlanDraftView:
        """Open an empty plan for the lesson, to be written from ``source``."""
        if not source.strip():
            raise DraftError("give the document to write the plan from")
        lesson = await self._lesson(db, session_id)
        draft = PlanDraft(
            draft_id=self._drafts.new_id(),
            session_id=session_id,
            source=source,
            created_by=created_by,
            author=author,
        )
        await self._drafts.add(db, draft)
        await db.commit()
        return PlanDraftView(draft, lesson, await self._planning.issues(db, session_id, {}))

    async def read(self, db: AsyncSession, *, draft_id: str, by: str) -> PlanDraftView:
        draft = await self._own(db, draft_id, by, for_update=False)
        return await self._view(db, draft)

    async def write(
        self, db: AsyncSession, *, draft_id: str, plan: object, by: str
    ) -> PlanDraftView:
        """Replace the whole plan. Returns it with what still stops it being saved."""
        draft = await self._own(db, draft_id, by, for_update=True)
        draft.write(plan)
        return await self._saved(db, draft)

    async def edit(
        self, db: AsyncSession, *, draft_id: str, path: str, value: object, by: str
    ) -> PlanDraftView:
        """Set one place in the plan, named by a JSON pointer; ``-`` appends to a list."""
        draft = await self._own(db, draft_id, by, for_update=True)
        draft.edit(path, value)
        return await self._saved(db, draft)

    async def submit(self, db: AsyncSession, *, draft_id: str, by: str) -> str:
        """Save the plan as a draft plan version for the teacher. Returns its ID."""
        draft = await self._own(db, draft_id, by, for_update=True)
        try:
            version_id = await self._planning.save(
                db, draft.session_id, draft.document, draft.author
            )
        except PlanRefusedError as error:
            raise DraftError(f"the plan cannot be saved yet: {error.issues}") from error
        draft.submitted(version_id)
        await self._drafts.save(db, draft)
        await db.commit()
        return version_id

    async def _saved(self, db: AsyncSession, draft: PlanDraft) -> PlanDraftView:
        await self._drafts.save(db, draft)
        await db.commit()
        return await self._view(db, draft)

    async def _view(self, db: AsyncSession, draft: PlanDraft) -> PlanDraftView:
        issues = await self._planning.issues(db, draft.session_id, draft.document)
        return PlanDraftView(draft, await self._lesson(db, draft.session_id), issues)

    async def _lesson(self, db: AsyncSession, session_id: str) -> PlanLesson:
        lesson = await self._planning.lesson(db, session_id)
        if lesson is None:
            raise DraftError(f"there is no lesson {session_id!r}")
        return lesson

    async def _own(
        self, db: AsyncSession, draft_id: str, by: str, *, for_update: bool
    ) -> PlanDraft:
        draft = await self._drafts.get(db, draft_id, for_update=for_update)
        if draft is None or draft.created_by != by:
            raise DraftError(f"there is no plan draft {draft_id!r} of yours")
        return draft
