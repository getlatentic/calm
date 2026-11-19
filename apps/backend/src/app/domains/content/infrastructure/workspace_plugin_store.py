"""The plugins each workspace added, in the ``workspace_plugins`` table."""

from __future__ import annotations

import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.content.application.plugins import PluginInstaller
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.models import WorkspacePluginRecord
from app.domains.content.infrastructure.plugin_store import SqlAlchemyPlugins
from app.domains.content.plugins.library import LibraryPlugin
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, SchoolMember, TermClassSubject
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork


class SqlAlchemyWorkspacePlugins:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None:
        role: WorkspaceRole | None = await self._db.scalar(
            select(SchoolMember.role).where(
                SchoolMember.school_id == school_id, SchoolMember.user_id == user_id
            )
        )
        return role

    async def added(self, school_id: uuid.UUID) -> set[str]:
        folders = await self._db.scalars(
            select(WorkspacePluginRecord.folder).where(WorkspacePluginRecord.school_id == school_id)
        )
        return set(folders)

    async def add(self, school_id: uuid.UUID, folder: str, added_by: uuid.UUID) -> None:
        self._db.add(WorkspacePluginRecord(school_id=school_id, folder=folder, added_by=added_by))
        await self._db.flush()

    async def remove(self, school_id: uuid.UUID, folder: str) -> None:
        await self._db.execute(
            delete(WorkspacePluginRecord).where(
                WorkspacePluginRecord.school_id == school_id,
                WorkspacePluginRecord.folder == folder,
            )
        )

    async def install(self, plugin: LibraryPlugin, by: str) -> None:
        installer = PluginInstaller(build_content_catalogue(), SqlAlchemyPlugins())
        for each in plugin.plugins:
            await installer.sync(self._db, each, plugin.digest, by)

    async def school_of_plan_version(self, plan_version_id: str) -> uuid.UUID | None:
        school_id: uuid.UUID | None = await self._db.scalar(
            select(Class.school_id)
            .join(TermClassSubject, TermClassSubject.class_id == Class.id)
            .join(SchemeOfWork, SchemeOfWork.term_class_subject_id == TermClassSubject.id)
            .join(LessonPeriod, LessonPeriod.scheme_of_work_id == SchemeOfWork.id)
            .join(LessonPlan, LessonPlan.lesson_period_id == LessonPeriod.id)
            .join(PlanVersion, PlanVersion.plan_id == LessonPlan.plan_id)
            .where(PlanVersion.version_id == plan_version_id)
            .limit(1)
        )
        return school_id

    async def workspaces_of(self, user_id: uuid.UUID) -> list[uuid.UUID]:
        return list(
            await self._db.scalars(
                select(SchoolMember.school_id).where(SchoolMember.user_id == user_id)
            )
        )

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
