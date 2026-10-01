"""Generate content of any engine type: the content service's generator for every one."""

from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.errors import ContentError
from app.domains.content.application.generation import GenerationChoices
from app.domains.content.domain.types import Level
from app.domains.content_engine.infrastructure.checker import CheckerStoppedError
from app.domains.content_engine.infrastructure.engine import (
    Engine,
    EngineIncompleteError,
    EngineRefusedError,
    Request,
)
from app.domains.content_engine.infrastructure.harness.opencode_home import link
from app.domains.content_engine.infrastructure.writer import WriterStoppedError


class EngineGenerator:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def check(self, level: Level, choices: GenerationChoices) -> None:
        if level is not Level.CLASS:
            raise ContentError(422, "engine_types_are_class_level_only")

    async def generate(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        type: str,
        level: Level,
        choices: GenerationChoices,
    ) -> str:
        self.check(level, choices)
        kept = f"new-{uuid.uuid4().hex}"
        request = Request(
            type=type, plan_version_id=plan_version_id, feedback=choices.instructions or ""
        )
        try:
            built = await self._engine.build_kept(request, key=kept)
        except EngineRefusedError as error:
            raise ContentError(422, str(error)) from error
        except (EngineIncompleteError, WriterStoppedError, CheckerStoppedError) as error:
            raise ContentError(502, str(error)) from error
        # The engine stores the content in sessions of its own. Ending this session's
        # transaction lets its next read see the new row under repeatable read.
        await db.commit()
        link(built.saved_as, kept)
        return built.saved_as
