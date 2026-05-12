from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from typing import cast

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.models.core import AcademicYear, GradeLevel, Subject
from app.domains.school.models.structure import Class, Course, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.school.schemas import (
    ClassResponse,
    GradeLevelOptionResponse,
    SchoolCreateRequest,
    SchoolResponse,
    SchoolSetupCatalogResponse,
    SchoolUpdateRequest,
    SchoolWorkspaceCreateRequest,
    SchoolWorkspaceResponse,
    SubjectOptionResponse,
    TeacherOptionResponse,
)
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.application import UserApplicationService
from app.domains.users.models import Teacher

DEFAULT_TERMS = ["First Term", "Second Term", "Third Term"]


@dataclass(frozen=True)
class SchoolApplicationError(Exception):
    status_code: int
    detail: str


class SchoolApplicationService:
    def __init__(self, users: UserApplicationService | None = None) -> None:
        self.users = users or UserApplicationService()

    async def list_classes(
        self,
        *,
        db: AsyncSession,
        grade: str | None,
        school_id: uuid.UUID | None,
    ) -> list[ClassResponse]:
        stmt = (
            select(
                Class,
                GradeLevel.name.label("grade_name"),
                School.id.label("school_id"),
                School.name.label("school_name"),
                School.code.label("school_code"),
            )
            .join(GradeLevel, Class.grade_level_id == GradeLevel.id)
            .join(School, Class.school_id == School.id)
            .order_by(School.name.asc(), GradeLevel.sequence.asc(), Class.name.asc())
        )
        if grade:
            stmt = stmt.where(GradeLevel.name == grade)
        if school_id is not None:
            stmt = stmt.where(School.id == school_id)

        result = await db.execute(stmt)
        rows = cast(list[tuple[Class, str, uuid.UUID, str, str]], list(result.all()))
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

    async def list_schools(self, *, db: AsyncSession) -> list[SchoolResponse]:
        class_count = func.count(func.distinct(Class.id))
        workspace_count = func.count(func.distinct(TeacherWorkspace.id))
        stmt = (
            select(
                School,
                class_count.label("class_count"),
                workspace_count.label("workspace_count"),
            )
            .outerjoin(Class, Class.school_id == School.id)
            .outerjoin(TermClassSubject, TermClassSubject.class_id == Class.id)
            .outerjoin(
                TeacherWorkspace,
                TeacherWorkspace.term_class_subject_id == TermClassSubject.id,
            )
            .group_by(School.id)
            .order_by(School.created_at.desc(), School.name.asc())
        )
        result = await db.execute(stmt)
        rows = cast(list[tuple[School, int, int]], list(result.all()))
        return [
            SchoolResponse(
                id=school.id,
                name=school.name,
                school_code=school.code,
                default_academic_year=school.default_academic_year,
                current_term=school.current_term,
                created_at=school.created_at,
                class_count=class_total,
                workspace_count=workspace_total,
            )
            for school, class_total, workspace_total in rows
        ]

    async def create_school(
        self,
        *,
        db: AsyncSession,
        payload: SchoolCreateRequest,
    ) -> SchoolResponse:
        school_code = self._normalize_code(payload.school_code)
        existing = await db.execute(
            select(School).where(
                (School.code == school_code) | (School.name == payload.name.strip())
            )
        )
        if existing.scalars().first() is not None:
            raise SchoolApplicationError(409, "school_exists")

        school = School(
            name=payload.name.strip(),
            code=school_code,
            default_academic_year=_strip_or_none(payload.default_academic_year),
            current_term=_strip_or_none(payload.current_term),
        )
        db.add(school)
        await db.commit()
        await db.refresh(school)
        return SchoolResponse(
            id=school.id,
            name=school.name,
            school_code=school.code,
            default_academic_year=school.default_academic_year,
            current_term=school.current_term,
            created_at=school.created_at,
            class_count=0,
            workspace_count=0,
        )

    async def get_school(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID,
    ) -> SchoolResponse:
        school = await self._school_or_error(db=db, school_id=school_id)
        class_total, workspace_total = await self._school_counts(db=db, school_id=school.id)
        return SchoolResponse(
            id=school.id,
            name=school.name,
            school_code=school.code,
            default_academic_year=school.default_academic_year,
            current_term=school.current_term,
            created_at=school.created_at,
            class_count=class_total,
            workspace_count=workspace_total,
        )

    async def update_school(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID,
        payload: SchoolUpdateRequest,
    ) -> SchoolResponse:
        school = await self._school_or_error(db=db, school_id=school_id)
        school_code = self._normalize_code(payload.school_code)
        existing = await db.execute(
            select(School).where(
                School.id != school.id,
                (School.code == school_code) | (School.name == payload.name.strip()),
            )
        )
        if existing.scalars().first() is not None:
            raise SchoolApplicationError(409, "school_exists")

        school.name = payload.name.strip()
        school.code = school_code
        school.default_academic_year = _strip_or_none(payload.default_academic_year)
        school.current_term = _strip_or_none(payload.current_term)
        await db.commit()
        await db.refresh(school)
        class_total, workspace_total = await self._school_counts(db=db, school_id=school.id)
        return SchoolResponse(
            id=school.id,
            name=school.name,
            school_code=school.code,
            default_academic_year=school.default_academic_year,
            current_term=school.current_term,
            created_at=school.created_at,
            class_count=class_total,
            workspace_count=workspace_total,
        )

    async def list_setup_catalog(self, *, db: AsyncSession) -> SchoolSetupCatalogResponse:
        grade_levels = await db.execute(select(GradeLevel).order_by(GradeLevel.sequence.asc()))
        subjects = await db.execute(select(Subject).order_by(Subject.name.asc()))
        academic_years = await db.execute(
            select(AcademicYear).order_by(AcademicYear.start_date.desc())
        )
        teachers = await self.users.list_teachers(db=db)

        year_names = [year.name for year in academic_years.scalars().all()]
        if not year_names:
            year_names = ["2025/2026", "2024/2025"]

        return SchoolSetupCatalogResponse(
            grade_levels=[
                GradeLevelOptionResponse(id=grade.id, name=grade.name)
                for grade in grade_levels.scalars().all()
            ],
            subjects=[
                SubjectOptionResponse(id=subject.id, name=subject.name, code=subject.code)
                for subject in subjects.scalars().all()
            ],
            teachers=[self._teacher_option(teacher) for teacher in teachers],
            academic_years=year_names,
            suggested_terms=list(DEFAULT_TERMS),
        )

    async def list_workspaces(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID | None,
    ) -> list[SchoolWorkspaceResponse]:
        stmt = (
            select(
                TeacherWorkspace,
                School,
                Class,
                GradeLevel,
                Subject,
                TermClassSubject,
                Teacher,
            )
            .join(TermClassSubject, TeacherWorkspace.term_class_subject_id == TermClassSubject.id)
            .join(Class, TermClassSubject.class_id == Class.id)
            .join(School, Class.school_id == School.id)
            .join(Course, TermClassSubject.course_id == Course.id)
            .join(GradeLevel, Course.grade_level_id == GradeLevel.id)
            .join(Subject, Course.subject_id == Subject.id)
            .join(Teacher, TeacherWorkspace.teacher_id == Teacher.id)
            .order_by(
                School.name.asc(),
                GradeLevel.sequence.asc(),
                Subject.name.asc(),
                TermClassSubject.term.asc(),
                Teacher.full_name.asc(),
            )
        )
        if school_id is not None:
            stmt = stmt.where(School.id == school_id)

        result = await db.execute(stmt)
        rows = cast(
            list[
                tuple[
                    TeacherWorkspace,
                    School,
                    Class,
                    GradeLevel,
                    Subject,
                    TermClassSubject,
                    Teacher,
                ]
            ],
            list(result.all()),
        )
        return [self._workspace_response(*row) for row in rows]

    async def create_workspace(
        self,
        *,
        db: AsyncSession,
        payload: SchoolWorkspaceCreateRequest,
    ) -> SchoolWorkspaceResponse:
        school = await db.get(School, payload.school_id)
        if school is None:
            raise SchoolApplicationError(404, "school_not_found")

        teacher = await db.get(Teacher, payload.teacher_id)
        if teacher is None:
            raise SchoolApplicationError(404, "teacher_not_found")

        grade_level = await self._grade_level_by_name(db, payload.grade_level_name)
        subject = await self._subject_by_code(db, payload.subject_code)

        classroom = await self._get_or_create_class(
            db=db,
            school=school,
            grade_level=grade_level,
            class_name=payload.class_name,
        )
        course = await self._get_or_create_course(
            db=db,
            grade_level=grade_level,
            subject=subject,
        )
        term_class_subject = await self._get_or_create_term_class_subject(
            db=db,
            classroom=classroom,
            course=course,
            term=payload.term,
            academic_year=payload.academic_year,
        )
        workspace = await self._get_or_create_workspace(
            db=db,
            teacher=teacher,
            term_class_subject=term_class_subject,
            is_primary=payload.is_primary,
        )
        return self._workspace_response(
            workspace,
            school,
            classroom,
            grade_level,
            subject,
            term_class_subject,
            teacher,
        )

    async def _grade_level_by_name(self, db: AsyncSession, name: str) -> GradeLevel:
        result = await db.execute(select(GradeLevel).where(GradeLevel.name == name.strip()))
        grade_level = result.scalars().first()
        if grade_level is None:
            raise SchoolApplicationError(404, "grade_level_not_found")
        return grade_level

    async def _subject_by_code(self, db: AsyncSession, code: str) -> Subject:
        result = await db.execute(select(Subject).where(Subject.code == code.strip().upper()))
        subject = result.scalars().first()
        if subject is None:
            raise SchoolApplicationError(404, "subject_not_found")
        return subject

    async def _get_or_create_class(
        self,
        *,
        db: AsyncSession,
        school: School,
        grade_level: GradeLevel,
        class_name: str,
    ) -> Class:
        normalized_name = class_name.strip()
        result = await db.execute(
            select(Class).where(Class.school_id == school.id, Class.name == normalized_name)
        )
        classroom = result.scalars().first()
        if classroom is not None:
            return classroom

        classroom = Class(
            name=normalized_name,
            school_id=school.id,
            grade_level_id=grade_level.id,
        )
        db.add(classroom)
        await db.commit()
        await db.refresh(classroom)
        return classroom

    async def _get_or_create_course(
        self,
        *,
        db: AsyncSession,
        grade_level: GradeLevel,
        subject: Subject,
    ) -> Course:
        result = await db.execute(
            select(Course).where(
                Course.grade_level_id == grade_level.id,
                Course.subject_id == subject.id,
            )
        )
        course = result.scalars().first()
        if course is not None:
            return course

        course = Course(
            name=f"{grade_level.name} {subject.name}",
            description=None,
            subject_id=subject.id,
            grade_level_id=grade_level.id,
        )
        db.add(course)
        await db.commit()
        await db.refresh(course)
        return course

    async def _get_or_create_term_class_subject(
        self,
        *,
        db: AsyncSession,
        classroom: Class,
        course: Course,
        term: str,
        academic_year: str,
    ) -> TermClassSubject:
        normalized_term = term.strip()
        normalized_year = academic_year.strip()
        result = await db.execute(
            select(TermClassSubject).where(
                TermClassSubject.class_id == classroom.id,
                TermClassSubject.course_id == course.id,
                TermClassSubject.term == normalized_term,
                TermClassSubject.year == normalized_year,
            )
        )
        term_class_subject = result.scalars().first()
        if term_class_subject is not None:
            return term_class_subject

        term_class_subject = TermClassSubject(
            class_id=classroom.id,
            course_id=course.id,
            term=normalized_term,
            year=normalized_year,
        )
        db.add(term_class_subject)
        await db.commit()
        await db.refresh(term_class_subject)
        return term_class_subject

    async def _get_or_create_workspace(
        self,
        *,
        db: AsyncSession,
        teacher: Teacher,
        term_class_subject: TermClassSubject,
        is_primary: bool,
    ) -> TeacherWorkspace:
        result = await db.execute(
            select(TeacherWorkspace).where(
                TeacherWorkspace.teacher_id == teacher.id,
                TeacherWorkspace.term_class_subject_id == term_class_subject.id,
            )
        )
        workspace = result.scalars().first()
        if workspace is None:
            workspace = TeacherWorkspace(
                teacher_id=teacher.id,
                term_class_subject_id=term_class_subject.id,
                is_primary=is_primary,
            )
            db.add(workspace)
        elif is_primary and not workspace.is_primary:
            workspace.is_primary = True

        await db.commit()
        await db.refresh(workspace)
        return workspace

    def _teacher_option(self, teacher: Teacher) -> TeacherOptionResponse:
        return TeacherOptionResponse(
            id=teacher.id,
            full_name=teacher.full_name,
            auth_id=teacher.auth_id,
            email=teacher.email,
        )

    async def _school_or_error(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID,
    ) -> School:
        school = await db.get(School, school_id)
        if school is None:
            raise SchoolApplicationError(404, "school_not_found")
        return school

    async def _school_counts(
        self,
        *,
        db: AsyncSession,
        school_id: uuid.UUID,
    ) -> tuple[int, int]:
        class_stmt = select(func.count(func.distinct(Class.id))).where(Class.school_id == school_id)
        workspace_stmt = (
            select(func.count(func.distinct(TeacherWorkspace.id)))
            .select_from(TeacherWorkspace)
            .join(TermClassSubject, TeacherWorkspace.term_class_subject_id == TermClassSubject.id)
            .join(Class, TermClassSubject.class_id == Class.id)
            .where(Class.school_id == school_id)
        )
        class_total = (await db.execute(class_stmt)).scalar_one()
        workspace_total = (await db.execute(workspace_stmt)).scalar_one()
        return int(class_total), int(workspace_total)

    def _workspace_response(
        self,
        workspace: TeacherWorkspace,
        school: School,
        classroom: Class,
        grade_level: GradeLevel,
        subject: Subject,
        term_class_subject: TermClassSubject,
        teacher: Teacher,
    ) -> SchoolWorkspaceResponse:
        workspace_name = " · ".join(
            [
                school.name,
                classroom.name,
                subject.name,
                term_class_subject.term,
                teacher.full_name or teacher.email,
            ]
        )
        return SchoolWorkspaceResponse(
            workspace_id=workspace.id,
            term_class_subject_id=term_class_subject.id,
            school_id=school.id,
            school_name=school.name,
            school_code=school.code,
            class_id=classroom.id,
            class_name=classroom.name,
            grade_level=grade_level.name,
            subject_name=subject.name,
            subject_code=subject.code,
            term=term_class_subject.term,
            academic_year=term_class_subject.year,
            teacher_id=teacher.id,
            teacher_name=teacher.full_name,
            workspace_name=workspace_name,
            is_primary=workspace.is_primary,
            created_at=workspace.created_at,
        )

    def _normalize_code(self, value: str) -> str:
        normalized = re.sub(r"[^A-Z0-9]+", "-", value.upper()).strip("-")
        if not normalized:
            raise SchoolApplicationError(422, "school_code_invalid")
        return normalized


def _strip_or_none(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None
