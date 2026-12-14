"""Read a lesson's board: its plan versions, the drafts made from them, and what they saved.

A board costs four queries however many materials and versions the lesson has: the content
types, the plan's versions, the class drafts of those versions, and the content they saved.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable, Sequence
from dataclasses import replace

from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.specification.types import ArtefactReviewStatus
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact, ContentVersion
from app.domains.artefacts.types.lesson_plan.domain.current_version import VersionStanding
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.content.infrastructure.type_registry import SqlAlchemyContentTypes
from app.domains.content_engine.application.lesson_board.board import LessonBoard, project_board
from app.domains.content_engine.application.lesson_board.plan import PlanVersionRecord
from app.domains.content_engine.application.lesson_board.rows import DraftRecord, SavedMaterial
from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.domains.content_engine.infrastructure.plan_progress import outline_being_written


async def _plan_versions(db: AsyncSession, period: uuid.UUID) -> list[PlanVersionRecord]:
    rows = await db.execute(
        select(PlanVersion, LessonPlan.title)
        .join(LessonPlan, LessonPlan.plan_id == PlanVersion.plan_id)
        .where(LessonPlan.lesson_period_id == period)
    )
    return [
        PlanVersionRecord(
            standing=VersionStanding(
                version.version_id, version.status, version.approved_at, version.created_at
            ),
            plan_title=title,
            body=SessionPlanView.model_validate(version.session_plan or {}),
        )
        for version, title in rows.all()
    ]


def _draft(row: ContentDraftRecord) -> DraftRecord:
    return DraftRecord(
        draft_id=row.draft_id,
        type=row.type,
        kind=row.kind,
        status=row.status,
        plan_version_id=str(row.plan_version_id),
        units=[unit for unit in row.units or [] if isinstance(unit, dict)],
        parts=dict(row.parts or {}),
        saved_as=row.saved_as,
        created_at=row.created_at,
        made_in=row.made_in,
    )


async def _class_drafts(db: AsyncSession, version_ids: Sequence[str]) -> list[DraftRecord]:
    rows = await db.scalars(
        select(ContentDraftRecord)
        .where(ContentDraftRecord.plan_version_id.in_(version_ids))
        .where(ContentDraftRecord.student_id.is_(None))
    )
    return [_draft(row) for row in rows]


async def _saved(db: AsyncSession, content_ids: set[str]) -> dict[str, SavedMaterial]:
    """Each material with its newest version: a draft after an approval is newer than the row."""
    if not content_ids:
        return {}
    rows = await db.execute(
        select(
            Artefact.artefact_id,
            Artefact.version,
            Artefact.review_status,
            func.max(ContentVersion.number),
        )
        .outerjoin(ContentVersion, ContentVersion.artefact_id == Artefact.artefact_id)
        .where(Artefact.artefact_id.in_(content_ids))
        .group_by(Artefact.artefact_id, Artefact.version, Artefact.review_status)
    )
    return {
        content_id: SavedMaterial(
            content_id,
            max(version, newest or 0),
            review_status == ArtefactReviewStatus.REJECTED,
        )
        for content_id, version, review_status, newest in rows.all()
    }


async def read_lesson_board(
    db: AsyncSession, lesson_id: str, *, is_working: Callable[[str], bool]
) -> LessonBoard:
    """The board of the lesson named by its period id.

    ``is_working`` says whether a turn of a chat runs now. A lesson with no plan version yet shows
    the plan as far as the agent has written it.
    """
    types = await SqlAlchemyContentTypes().all(db)
    versions = await _plan_versions(db, uuid.UUID(lesson_id))
    drafts = await _class_drafts(db, [v.version_id for v in versions]) if versions else []
    saved = await _saved(db, {d.saved_as for d in drafts if d.saved_as is not None})
    chats = {d.made_in for d in drafts if d.is_open and d.made_in is not None}
    working = frozenset(chat for chat in chats if is_working(chat))
    board = project_board(versions, drafts, saved, types, working_chats=working)
    if board.plan is not None:
        return board
    drafting = await outline_being_written(db, lesson_id, is_working=is_working)
    return replace(board, drafting=drafting)
