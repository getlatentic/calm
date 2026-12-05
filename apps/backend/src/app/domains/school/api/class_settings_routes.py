"""Change a class of a workspace once it is set up."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Response, status
from pydantic import Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.api.workspace_routes import person_of, refusal
from app.domains.school.application import class_settings
from app.domains.school.application.class_setup import NAME_LIMIT
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.shared.auth import Actor, get_actor
from app.shared.schema_base import StrictRequest

router = APIRouter(tags=["workspaces"])


class ClassRename(StrictRequest):
    name: str = Field(min_length=1, max_length=NAME_LIMIT)


def _store(db: AsyncSession = Depends(get_db)) -> SqlAlchemyClassSetup:
    return SqlAlchemyClassSetup(db)


@router.patch(
    "/workspaces/{workspace_id}/classes/{class_id}", status_code=status.HTTP_204_NO_CONTENT
)
async def rename_class(
    workspace_id: uuid.UUID,
    class_id: uuid.UUID,
    payload: ClassRename,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyClassSetup = Depends(_store),
) -> Response:
    """The owner renames a class of the workspace."""
    try:
        await class_settings.rename_class(
            store,
            school_id=workspace_id,
            class_id=class_id,
            caller=person_of(actor),
            name=payload.name,
        )
    except SchoolApplicationError as error:
        raise refusal(error) from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)
