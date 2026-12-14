"""The lesson board: the plan's steps as columns, and each material made from it as a row."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.api.lesson_access import owned_lesson
from app.domains.content.infrastructure.wiring import LESSON_DESK
from app.domains.content_engine.infrastructure.lesson_board_reads import read_lesson_board
from app.shared.auth import Actor
from app.shared.authz import requires

router = APIRouter(prefix="/lessons", tags=["lesson-board"])


class _FromBoard(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class BoardStepResponse(_FromBoard):
    step_id: str
    kind: str
    title: str | None
    #: One short line for the step's column.
    summary: str | None
    minutes: int | None
    #: Fuller text for reviewing the plan.
    detail: str | None


class BoardPlanResponse(_FromBoard):
    version_id: str
    status: Literal["draft", "approved"]
    title: str | None
    objective: str | None
    #: The steps' minutes added up; none while a step has no minutes.
    minutes: int | None
    steps: list[BoardStepResponse]


class DraftingStepResponse(_FromBoard):
    title: str
    minutes: int | None


class DraftingPlanResponse(_FromBoard):
    """The plan as far as the agent has written it: the steps so far, and how many parts are in."""

    objectives: list[str]
    steps: list[DraftingStepResponse]
    written: int
    total: int


class BoardCellResponse(_FromBoard):
    state: Literal["done", "writing", "waiting"]
    title: str | None
    lines: list[str]
    count: int | None


class BoardRowResponse(_FromBoard):
    type: str
    label: str
    #: The saved material; none while only an open draft of it exists.
    content_id: str | None
    #: The material's newest version.
    version: int | None
    #: Whether a turn of the chat that opened its draft is writing it now.
    writing: bool
    #: The plan version its parts come from.
    made_from: str
    #: A short total, such as "12 slides".
    count: str | None
    #: By plan step id; a part not written for one step is under "lesson".
    cells: dict[str, BoardCellResponse]


class LessonBoardResponse(_FromBoard):
    plan: BoardPlanResponse | None
    #: The current plan's steps that differ from the version a row was made from.
    changed_steps: list[str]
    rows: list[BoardRowResponse]
    #: Set while the plan is being written and has no version yet.
    drafting: DraftingPlanResponse | None


@router.get("/{lesson_id}/board", response_model=LessonBoardResponse)
async def lesson_board(
    lesson_id: str,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> LessonBoardResponse:
    """The lesson's current plan and, for each material made from it, its part for each step."""
    lesson = await owned_lesson(actor, db, lesson_id)

    def is_working(chat_id: str) -> bool:
        return bool(LESSON_DESK.standing(lesson, chat_id).get("working"))

    board = await read_lesson_board(db, lesson, is_working=is_working)
    return LessonBoardResponse.model_validate(board)
