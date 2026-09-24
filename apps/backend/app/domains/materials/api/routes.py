"""Material types and their specs; materials, their revisions and their approvals."""

from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefacts.core.application.ports import Approval
from app.domains.artefacts.types.lesson_plan.application.ownership import (
    teacher_owned_plan_version_ids,
    teacher_owns_plan_version,
)
from app.domains.materials.api.schemas import (
    ApprovalRequest,
    ApprovalResponse,
    GenerateMaterialRequest,
    MaterialResponse,
    MaterialSummary,
    MaterialTypeResponse,
    RevisionRequest,
    RevisionResponse,
    SpecBody,
    SpecResponse,
)
from app.domains.materials.application.errors import MaterialError
from app.domains.materials.application.records import Material, MaterialRecord
from app.domains.materials.domain.types import Level, MaterialType
from app.domains.materials.infrastructure.wiring import (
    build_material_catalogue,
    build_material_service,
)
from app.shared.auth import ROLE_TEACHER, Actor
from app.shared.authz import requires

router = APIRouter(prefix="/materials", tags=["materials"])


def _raise(error: MaterialError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail) from error


async def _assert_owns(actor: Actor, db: AsyncSession, plan_version_id: str) -> None:
    """A teacher works only on plan versions of a class and subject they teach."""
    if (
        actor.role == ROLE_TEACHER
        and actor.teacher_id is not None
        and not await teacher_owns_plan_version(
            db, teacher_id=actor.teacher_id, plan_version_id=plan_version_id
        )
    ):
        raise HTTPException(status_code=403, detail="not_your_class")


def _summary(record: MaterialRecord) -> MaterialSummary:
    return MaterialSummary(
        id=record.material_id,
        type=record.type,
        level=record.level,
        plan_version_id=record.plan_version_id,
        student_id=record.student_id,
        version=record.version,
        review_status=record.review_status,
        created_at=record.created_at,
        provenance=record.provenance,
    )


def _material(material: Material) -> MaterialResponse:
    return MaterialResponse(**_summary(material.record).model_dump(), content=material.content)


def _revision(record: RevisionRecord) -> RevisionResponse:
    return RevisionResponse(
        turn_number=record.turn_number,
        feedback=record.instruction,
        summary=record.summary,
        created_at=record.created_at,
    )


def _approval(approval: Approval) -> ApprovalResponse:
    return ApprovalResponse(
        id=approval.approval_id,
        approved_version=approval.approved_version,
        approved_by=approval.approved_by,
        approved_at=approval.approved_at,
    )


# Types are declared before /{material_id}, so "types" is never read as a material's ID.


@router.get("/types", response_model=list[MaterialTypeResponse])
async def list_material_types(
    _actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> list[MaterialTypeResponse]:
    """Every material type with its current spec."""
    types = await build_material_catalogue().types(db)
    return [MaterialTypeResponse(type=type, spec=SpecResponse.of(spec)) for type, spec in types]


@router.get("/types/{type}", response_model=MaterialTypeResponse)
async def get_material_type(
    type: MaterialType,
    _actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> MaterialTypeResponse:
    try:
        spec = await build_material_catalogue().current(db, type)
    except MaterialError as error:
        _raise(error)
    return MaterialTypeResponse(type=type, spec=SpecResponse.of(spec))


@router.get("/types/{type}/specs", response_model=list[SpecResponse])
async def list_specs(
    type: MaterialType,
    _actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> list[SpecResponse]:
    """Every revision of the type's spec, oldest first."""
    return [SpecResponse.of(spec) for spec in await build_material_catalogue().history(db, type)]


@router.post("/types/{type}/specs", response_model=SpecResponse, status_code=201)
async def add_spec(
    type: MaterialType,
    body: SpecBody,
    actor: Actor = Depends(requires(obj="material_type:*", act="revise")),
    db: AsyncSession = Depends(get_db),
) -> SpecResponse:
    """Add the type's next spec revision. Materials already made keep the revision they used."""
    try:
        spec = await build_material_catalogue().add(db, type, body.as_fields(), actor.display_name)
    except MaterialError as error:
        _raise(error)
    return SpecResponse.of(spec)


@router.get("/types/{type}/specs/{revision}", response_model=SpecResponse)
async def get_spec(
    type: MaterialType,
    revision: int,
    _actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> SpecResponse:
    try:
        spec = await build_material_catalogue().revision(db, type, revision)
    except MaterialError as error:
        _raise(error)
    return SpecResponse.of(spec)


@router.post("", response_model=MaterialResponse, status_code=201)
async def generate_material(
    body: GenerateMaterialRequest,
    actor: Actor = Depends(requires(obj="material:*", act="create")),
    db: AsyncSession = Depends(get_db),
) -> MaterialResponse:
    """Generate a material from a frozen plan version. It stays pending until approved."""
    await _assert_owns(actor, db, body.plan_version_id)
    try:
        material = await build_material_service().generate(
            db,
            plan_version_id=body.plan_version_id,
            type=body.type,
            level=body.level,
            pipeline=body.pipeline,
        )
    except MaterialError as error:
        _raise(error)
    return _material(material)


@router.get("", response_model=list[MaterialSummary])
async def find_materials(
    plan_version_id: str | None = None,
    type: MaterialType | None = None,
    level: Level | None = None,
    student_id: str | None = None,
    actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> list[MaterialSummary]:
    """Materials matching every filter given, newest first. A teacher sees only their classes'."""
    if plan_version_id is not None:
        await _assert_owns(actor, db, plan_version_id)
    records = await build_material_service().find(
        db, plan_version_id=plan_version_id, type=type, level=level, student_id=student_id
    )
    if actor.role == ROLE_TEACHER and actor.teacher_id is not None and plan_version_id is None:
        owned = set(await teacher_owned_plan_version_ids(db, teacher_id=actor.teacher_id))
        records = [record for record in records if record.plan_version_id in owned]
    return [_summary(record) for record in records]


async def _owned_record(actor: Actor, db: AsyncSession, material_id: str) -> MaterialRecord:
    try:
        record = await build_material_service().record(db, material_id)
    except MaterialError as error:
        _raise(error)
    await _assert_owns(actor, db, record.plan_version_id)
    return record


@router.get("/{material_id}", response_model=MaterialResponse)
async def get_material(
    material_id: str,
    actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> MaterialResponse:
    await _owned_record(actor, db, material_id)
    return _material(await build_material_service().get(db, material_id))


@router.post("/{material_id}/revisions", response_model=RevisionResponse, status_code=201)
async def revise_material(
    material_id: str,
    body: RevisionRequest,
    actor: Actor = Depends(requires(obj="artefact_revision:*", act="revise")),
    db: AsyncSession = Depends(get_db),
) -> RevisionResponse:
    """Revise the material with the teacher's feedback. It goes back to pending review."""
    await _owned_record(actor, db, material_id)
    try:
        revision = await build_material_service().revise(
            db, material_id=material_id, feedback=body.feedback, requested_by=actor.display_name
        )
    except MaterialError as error:
        _raise(error)
    return _revision(revision)


@router.get("/{material_id}/revisions", response_model=list[RevisionResponse])
async def list_revisions(
    material_id: str,
    actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> list[RevisionResponse]:
    await _owned_record(actor, db, material_id)
    return [_revision(r) for r in await build_material_service().revisions(db, material_id)]


@router.post("/{material_id}/approvals", response_model=MaterialResponse, status_code=201)
async def approve_material(
    material_id: str,
    body: ApprovalRequest,
    actor: Actor = Depends(requires(obj="material:*", act="approve")),
    db: AsyncSession = Depends(get_db),
) -> MaterialResponse:
    """Approve the version the teacher reviewed. A class test is then sent to its students."""
    await _owned_record(actor, db, material_id)
    try:
        material = await build_material_service().approve(
            db,
            material_id=material_id,
            expected_version=body.expected_version,
            approved_by=actor.display_name,
        )
    except MaterialError as error:
        _raise(error)
    return _material(material)


@router.get("/{material_id}/approvals", response_model=list[ApprovalResponse])
async def list_approvals(
    material_id: str,
    actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> list[ApprovalResponse]:
    await _owned_record(actor, db, material_id)
    return [_approval(a) for a in await build_material_service().approvals(db, material_id)]
