"""A workspace's classes: set one up or add a subject to it, and who teaches each subject."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.api.workspace_routes import person_of, refusal
from app.domains.school.application import class_setup, class_teaching
from app.domains.school.application.class_teaching_ports import WorkspaceClass
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.school.infrastructure.class_teaching_store import SqlAlchemyClassTeaching
from app.shared.auth import Actor, get_actor
from app.shared.schema_base import StrictRequest

router = APIRouter(tags=["workspaces"])


class CurriculumResponse(BaseModel):
    course_id: uuid.UUID
    name: str
    terms: list[str]
    grade_level_id: uuid.UUID
    #: The grade, such as "JSS1", and the subject, such as "Mathematics": two fields, not one name.
    grade: str
    subject: str


class ClassSetupRequest(StrictRequest):
    course_id: uuid.UUID
    name: str = Field(min_length=1, max_length=class_setup.NAME_LIMIT)
    term: str = Field(min_length=1, max_length=50)


class SubjectRequest(StrictRequest):
    course_id: uuid.UUID
    term: str = Field(min_length=1, max_length=50)


class ClassSetupResponse(BaseModel):
    """The caller's class workspace for the term they teach now, to open the class on."""

    teaching_workspace_id: uuid.UUID


class TeacherResponse(BaseModel):
    user_id: uuid.UUID
    name: str


class SubjectResponse(BaseModel):
    course_id: uuid.UUID
    #: The course, such as "JSS1 Mathematics"; ``subject`` is the subject alone, "Mathematics".
    name: str
    subject: str
    teachers: list[TeacherResponse]


class ClassResponse(BaseModel):
    class_id: uuid.UUID
    name: str
    grade_level_id: uuid.UUID
    grade: str
    subjects: list[SubjectResponse]


class TeachingResponse(BaseModel):
    classes: list[ClassResponse]
    #: The caller owns the workspace, so they assign its teachers.
    can_change: bool


def _setup(db: AsyncSession = Depends(get_db)) -> SqlAlchemyClassSetup:
    return SqlAlchemyClassSetup(db)


def _teaching(db: AsyncSession = Depends(get_db)) -> SqlAlchemyClassTeaching:
    return SqlAlchemyClassTeaching(db)


@router.get("/curricula", response_model=list[CurriculumResponse])
async def curricula(
    actor: Actor = Depends(get_actor), store: SqlAlchemyClassSetup = Depends(_setup)
) -> list[CurriculumResponse]:
    """The curricula a class can be set up from, each with the terms it covers."""
    person_of(actor)
    return [
        CurriculumResponse(
            course_id=c.course_id,
            name=c.name,
            terms=list(c.terms),
            grade_level_id=c.grade_level_id,
            grade=c.grade,
            subject=c.subject,
        )
        for c in await store.curricula()
    ]


@router.post("/workspaces/{workspace_id}/classes", response_model=ClassSetupResponse)
async def add_class(
    workspace_id: uuid.UUID,
    payload: ClassSetupRequest,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyClassSetup = Depends(_setup),
) -> ClassSetupResponse:
    """Set up a class from a curriculum in the caller's workspace, opened on the current term."""
    try:
        opened = await class_setup.add_class(
            store,
            school_id=workspace_id,
            caller=person_of(actor),
            course_id=payload.course_id,
            name=payload.name,
            current_term=payload.term,
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return ClassSetupResponse(teaching_workspace_id=opened)


@router.post(
    "/workspaces/{workspace_id}/classes/{class_id}/subjects", response_model=ClassSetupResponse
)
async def add_subject(
    workspace_id: uuid.UUID,
    class_id: uuid.UUID,
    payload: SubjectRequest,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyClassSetup = Depends(_setup),
) -> ClassSetupResponse:
    """Teach a class of the workspace another curriculum, opened on the current term."""
    try:
        opened = await class_setup.add_subject(
            store,
            school_id=workspace_id,
            class_id=class_id,
            caller=person_of(actor),
            course_id=payload.course_id,
            current_term=payload.term,
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return ClassSetupResponse(teaching_workspace_id=opened)


def _class(found: WorkspaceClass) -> ClassResponse:
    return ClassResponse(
        class_id=found.class_id,
        name=found.name,
        grade_level_id=found.grade_level_id,
        grade=found.grade,
        subjects=[
            SubjectResponse(
                course_id=s.course_id,
                name=s.name,
                subject=s.subject,
                teachers=[TeacherResponse(user_id=t.user_id, name=t.name) for t in s.teachers],
            )
            for s in found.subjects
        ],
    )


async def _answer(
    store: SqlAlchemyClassTeaching, workspace_id: uuid.UUID, actor: Actor
) -> TeachingResponse:
    try:
        found = await class_teaching.teaching_of(
            store, school_id=workspace_id, caller=person_of(actor)
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return TeachingResponse(classes=[_class(c) for c in found.classes], can_change=found.can_change)


@router.get("/workspaces/{workspace_id}/teaching", response_model=TeachingResponse)
async def teaching(
    workspace_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyClassTeaching = Depends(_teaching),
) -> TeachingResponse:
    """The workspace's classes, and who teaches each of their subjects."""
    return await _answer(store, workspace_id, actor)


async def _set_teaching(
    store: SqlAlchemyClassTeaching,
    actor: Actor,
    *,
    workspace_id: uuid.UUID,
    class_id: uuid.UUID,
    course_id: uuid.UUID,
    user_id: uuid.UUID,
    teaches: bool,
) -> TeachingResponse:
    try:
        await class_teaching.assign(
            store,
            school_id=workspace_id,
            class_id=class_id,
            course_id=course_id,
            caller=person_of(actor),
            teacher_id=user_id,
            teaches=teaches,
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return await _answer(store, workspace_id, actor)


_TEACHER = "/workspaces/{workspace_id}/classes/{class_id}/subjects/{course_id}/teachers/{user_id}"


@router.put(_TEACHER, response_model=TeachingResponse)
async def assign_teacher(
    workspace_id: uuid.UUID,
    class_id: uuid.UUID,
    course_id: uuid.UUID,
    user_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyClassTeaching = Depends(_teaching),
) -> TeachingResponse:
    """Assign a member to teach a subject of a class; the owner alone does."""
    return await _set_teaching(
        store, actor, workspace_id=workspace_id, class_id=class_id, course_id=course_id,
        user_id=user_id, teaches=True,
    )  # fmt: skip


@router.delete(_TEACHER, response_model=TeachingResponse)
async def unassign_teacher(
    workspace_id: uuid.UUID,
    class_id: uuid.UUID,
    course_id: uuid.UUID,
    user_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyClassTeaching = Depends(_teaching),
) -> TeachingResponse:
    """Stop a member teaching a subject of a class; their history stays."""
    return await _set_teaching(
        store, actor, workspace_id=workspace_id, class_id=class_id, course_id=course_id,
        user_id=user_id, teaches=False,
    )  # fmt: skip
