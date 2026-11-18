"""Read access to the published study: anyone may read its lessons; everything else is unchanged.

Each dependency lets a caller through without a permission check only when what they ask for
belongs to the published study. Otherwise it applies the route's usual permission.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from fastapi import Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.experiments.application.published_study import PublishedStudyReader
from app.domains.experiments.infrastructure.published_study import SqlAlchemyPublishedStudy
from app.shared.auth import Actor, get_actor
from app.shared.authz import enforce


def published_study_reader(db: AsyncSession = Depends(get_db)) -> PublishedStudyReader:
    return SqlAlchemyPublishedStudy(db)


def reads_experiment(*, obj: str, act: str) -> Callable[..., Awaitable[Actor]]:
    """For a route with an ``experiment_id`` path parameter."""

    async def _dep(
        experiment_id: str,
        actor: Actor = Depends(get_actor),
        db: AsyncSession = Depends(get_db),
        published: PublishedStudyReader = Depends(published_study_reader),
    ) -> Actor:
        if not await published.experiment_is_published(experiment_id):
            await enforce(actor, obj=obj, act=act, db=db)
        return actor

    return _dep


def reads_lesson(*, obj: str, act: str) -> Callable[..., Awaitable[Actor]]:
    """For a route with one ``plan_version_id`` query parameter."""

    async def _dep(
        plan_version_id: str = Query(..., min_length=1),
        actor: Actor = Depends(get_actor),
        db: AsyncSession = Depends(get_db),
        published: PublishedStudyReader = Depends(published_study_reader),
    ) -> Actor:
        if not await published.lessons_are_published([plan_version_id]):
            await enforce(actor, obj=obj, act=act, db=db)
        return actor

    return _dep


def reads_lessons(*, obj: str, act: str) -> Callable[..., Awaitable[Actor]]:
    """For a route with a repeated ``plan_version_id`` query parameter."""

    async def _dep(
        plan_version_id: list[str] = Query(..., min_length=1),
        actor: Actor = Depends(get_actor),
        db: AsyncSession = Depends(get_db),
        published: PublishedStudyReader = Depends(published_study_reader),
    ) -> Actor:
        if not await published.lessons_are_published(plan_version_id):
            await enforce(actor, obj=obj, act=act, db=db)
        return actor

    return _dep
