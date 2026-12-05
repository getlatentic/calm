"""A teacher or admin reads the lesson plans of lessons they teach; a researcher reads any."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator

import casbin
import pytest
import pytest_asyncio
from calm.specification.types import ArtefactReviewStatus, ArtefactScope, ArtefactType
from casbin.persist.adapters.string_adapter import StringAdapter
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.application.service import (
    LessonPlanApplicationService,
)
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor
from migrations.data.casbin_policy_seed import _CAPABILITY_POLICIES
from tests.lesson_support import lesson_taught_by, session_plan_payload

pytestmark = pytest.mark.asyncio

OWNER, OTHER, RESEARCHER = uuid.UUID(int=1), uuid.UUID(int=2), uuid.UUID(int=3)
ADMIN = uuid.UUID(int=4)
VERSION = "LPV-OWNED"
PREFIX = "/artefacts/lesson-plans"


def _actor(role: str, user: uuid.UUID) -> Actor:
    return Actor(role=role, auth_id=f"google|{user}", teacher_id=user)


@pytest_asyncio.fixture
async def client(db: AsyncSession, monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[AsyncClient]:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    db.add_all(lesson_taught_by("PLAN-OWNED", OWNER))
    db.add(
        PlanVersion(
            version_id=VERSION,
            plan_id="PLAN-OWNED",
            source_type="manual",
            session_plan=session_plan_payload(),
            status=PlanVersionStatus.APPROVED,
        )
    )
    db.add(
        Artefact(
            artefact_id="AT-OWNED",
            artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
            scope=ArtefactScope.CLASS_LEVEL.value,
            plan_version_id=VERSION,
            manifest={"sections": []},
            review_status=ArtefactReviewStatus.PENDING,
        )
    )
    await db.flush()
    policy = [f"p, {role}, {obj}, {act}, allow" for role, obj, act in _CAPABILITY_POLICIES]
    policy += [
        f"g, {OWNER}, teacher",
        f"g, {OTHER}, teacher",
        f"g, {RESEARCHER}, researcher",
        f"g, {ADMIN}, admin",
    ]
    enforcer = casbin.Enforcer(authz.MODEL_PATH, StringAdapter("\n".join(policy)))

    async def _enforcer() -> casbin.Enforcer:
        return enforcer

    monkeypatch.setattr(authz, "get_enforcer", _enforcer)
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http
    finally:
        app.dependency_overrides.clear()


async def _as(client: AsyncClient, actor: Actor, path: str) -> tuple[int, object]:
    app.dependency_overrides[get_actor] = lambda: actor
    response = await client.get(path)
    return response.status_code, response.json()


async def test_the_lists_hold_only_the_lessons_the_teacher_teaches(client: AsyncClient) -> None:
    owner, other, researcher = (
        _actor("teacher", OWNER),
        _actor("teacher", OTHER),
        _actor("research_manager", RESEARCHER),
    )

    _, owned = await _as(client, owner, PREFIX)
    _, theirs = await _as(client, other, PREFIX)
    _, anyones = await _as(client, researcher, PREFIX)
    _, owned_page = await _as(client, owner, f"{PREFIX}/previews")
    _, theirs_page = await _as(client, other, f"{PREFIX}/previews")

    assert [row["version_id"] for row in owned] == [VERSION]
    assert theirs == []
    assert [row["version_id"] for row in anyones] == [VERSION]
    assert owned_page["total"] == 1 and theirs_page["total"] == 0


async def test_asking_for_another_teachers_plan_by_id_finds_nothing(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def _no_unmet(*_args: object) -> list[str]:
        return []

    monkeypatch.setattr(LessonPlanApplicationService, "_unmet_requirements", _no_unmet)
    other = _actor("teacher", OTHER)

    refused = [
        (await _as(client, other, path))[0]
        for path in (f"{PREFIX}/{VERSION}", f"{PREFIX}/{VERSION}/lesson-plan.pdf")
    ]
    read, _ = await _as(client, _actor("teacher", OWNER), f"{PREFIX}/{VERSION}")

    assert refused == [404, 404]
    assert read == 200


async def test_a_teacher_filter_cannot_widen_the_list(client: AsyncClient) -> None:
    status, rows = await _as(client, _actor("teacher", OTHER), f"{PREFIX}?teacher_id={OWNER}")

    assert status == 200 and rows == []


async def test_an_admin_reads_only_the_lessons_they_teach(client: AsyncClient) -> None:
    admin = _actor("admin", ADMIN)

    status, listed = await _as(client, admin, PREFIX)
    by_id, _ = await _as(client, admin, f"{PREFIX}/{VERSION}")

    assert (status, listed) == (200, [])
    assert by_id == 404
