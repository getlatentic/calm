"""School CRUD + setup catalog + read-side listings.

The workspace provisioning cascade lives in its own service
(``workspace_provisioning_service``); all SQL lives in ``SchoolRepository``;
the response mappers live in ``responses``. This service is now pure
orchestration over the repo: listings, school CRUD, and the setup-catalog
read.
"""

from __future__ import annotations

import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.curriculum.domain.subject_offerings import SubjectCatalog
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.responses import (
    school_response,
    teacher_option_response,
    workspace_response,
)
from app.domains.school.domain.school_code import code_base, free_code
from app.domains.school.domain.school_kind import SchoolKind
from app.domains.school.infrastructure.repository import SchoolRepository
from app.domains.school.models.structure import School
from app.domains.school.schemas import (
    ClassResponse,
    GradeLevelOptionResponse,
    SchoolCreateRequest,
    SchoolResponse,
    SchoolSetupCatalogResponse,
    SchoolUpdateRequest,
    SchoolWorkspaceResponse,
    SubjectOptionResponse,
)
from app.domains.users.application import UserApplicationService
from app.shared.paging import Page, PageRequest

DEFAULT_TERMS = ["First Term", "Second Term", "Third Term"]
DEFAULT_ACADEMIC_YEARS = ["2025/2026", "2024/2025"]


def _strip_or_none(value: str | None) -> str | None:
    """Strip ``value``; return ``None`` for empty/whitespace-only/``None`` input."""
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


#: How often a new school's code is made again when a concurrent create took the one it chose.
_CODE_ATTEMPTS = 3


class SchoolApplicationService:
    """Own school CRUD + the setup-catalog read + the workspace listing."""

    def __init__(
        self,
        repository: SchoolRepository | None = None,
        users: UserApplicationService | None = None,
    ) -> None:
        self.repository = repository or SchoolRepository()
        self.users = users or UserApplicationService()

    async def list_classes(
        self,
        *,
        db: AsyncSession,
        grade: str | None,
        school_id: uuid.UUID | None,
    ) -> list[ClassResponse]:
        """List classes with their grade + school join, ordered for the dashboard."""
        rows = await self.repository.list_classes_with_school(db, grade=grade, school_id=school_id)
        return [
            ClassResponse(
                id=classroom.id,
                name=classroom.name,
                grade=grade_name,
                school_id=row_school_id,
                school_name=school_name,
                school_code=school_code,
            )
            for classroom, grade_name, row_school_id, school_name, school_code in rows
        ]

    async def page_of_schools(
        self, *, db: AsyncSession, request: PageRequest, kind: SchoolKind | None = None
    ) -> Page[SchoolResponse]:
        """One page of schools, newest first, of one kind or both, with their counts."""
        rows, total = await self.repository.page_of_schools_with_counts(db, request, kind)
        items = [
            school_response(school, class_count=class_total, workspace_count=workspace_total)
            for school, class_total, workspace_total in rows
        ]
        return Page.of(items, total, request)

    async def create_school(
        self,
        *,
        db: AsyncSession,
        payload: SchoolCreateRequest,
    ) -> SchoolResponse:
        """Create a school, unless a real school has its name; its code is made from the name."""
        name = payload.name.strip()
        if await self.repository.real_school_named(db, name) is not None:
            raise SchoolApplicationError(409, "school_exists")
        for _ in range(_CODE_ATTEMPTS):
            try:
                saved = await self._save_new_school(db, name, payload)
            except IntegrityError:
                await db.rollback()
                if await self.repository.real_school_named(db, name) is not None:
                    raise SchoolApplicationError(409, "school_exists") from None
                continue
            return school_response(saved, class_count=0, workspace_count=0)
        raise SchoolApplicationError(409, "school_code_taken")

    async def _save_new_school(
        self, db: AsyncSession, name: str, payload: SchoolCreateRequest
    ) -> School:
        base = code_base(name)
        school_code = free_code(base, await self.repository.codes_starting_with(db, base))
        return await self.repository.save_school(
            db,
            School(
                name=name,
                code=school_code,
                default_academic_year=_strip_or_none(payload.default_academic_year),
                current_term=_strip_or_none(payload.current_term),
            ),
        )

    async def get_school(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID,
    ) -> SchoolResponse:
        """Fetch one school with its derived counts."""
        school = await self._school_or_error(db=db, school_id=school_id)
        class_total, workspace_total = await self.repository.school_counts(db, school_id=school.id)
        return school_response(school, class_count=class_total, workspace_count=workspace_total)

    async def update_school(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID,
        payload: SchoolUpdateRequest,
    ) -> SchoolResponse:
        """Rename a school, unless another real school has the name; its code stays."""
        school = await self._school_or_error(db=db, school_id=school_id)
        name = payload.name.strip()
        if (
            school.kind == "school"
            and await self.repository.real_school_named(db, name, exclude_id=school.id) is not None
        ):
            raise SchoolApplicationError(409, "school_exists")
        school.name = name
        school.default_academic_year = _strip_or_none(payload.default_academic_year)
        school.current_term = _strip_or_none(payload.current_term)
        try:
            saved = await self.repository.save_school(db, school)
        except IntegrityError as exc:
            # A concurrent rename to the same name slipped past the check above and hit the
            # unique real_school_name at commit.
            await db.rollback()
            raise SchoolApplicationError(409, "school_exists") from exc
        class_total, workspace_total = await self.repository.school_counts(db, school_id=saved.id)
        return school_response(saved, class_count=class_total, workspace_count=workspace_total)

    def subject_offering_catalog(self) -> SubjectCatalog:
        """Return the curriculum-published subject-offering catalog (slots + fields + trades).

        Wraps ``curriculum.domain.subject_offerings.load_subject_catalog`` so
        the school transport layer doesn't import the curriculum domain
        directly (``api ↛ peer-domain``). Pure read — no DB; the catalog
        ships as a JSON file the curriculum domain validates on load.
        """
        from app.domains.curriculum.domain.subject_offerings import load_subject_catalog

        return load_subject_catalog()

    async def list_setup_catalog(self, *, db: AsyncSession) -> SchoolSetupCatalogResponse:
        """Return the dropdown choices for the school-setup workflow."""
        grade_levels = await self.repository.list_grade_levels(db)
        subjects = await self.repository.list_subjects(db)
        academic_years = await self.repository.list_academic_year_names(db)
        teachers = await self.users.list_teaching_staff(db=db)
        return SchoolSetupCatalogResponse(
            grade_levels=[
                GradeLevelOptionResponse(id=grade.id, name=grade.name) for grade in grade_levels
            ],
            subjects=[
                SubjectOptionResponse(id=subject.id, name=subject.name, code=subject.code)
                for subject in subjects
            ],
            teachers=[teacher_option_response(teacher) for teacher in teachers],
            academic_years=academic_years or list(DEFAULT_ACADEMIC_YEARS),
            suggested_terms=list(DEFAULT_TERMS),
        )

    async def list_workspaces(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID | None,
    ) -> list[SchoolWorkspaceResponse]:
        """List teacher workspaces with their full school/class/course/teacher graph."""
        rows = await self.repository.list_workspaces_with_relations(db, school_id=school_id)
        return [workspace_response(*row) for row in rows]

    async def _school_or_error(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID,
    ) -> School:
        school = await self.repository.get_school(db, school_id)
        if school is None:
            raise SchoolApplicationError(404, "school_not_found")
        return school
