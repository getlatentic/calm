"""Over HTTP: a server seeded without the experiment data says the study is not imported."""

from __future__ import annotations

import uuid

import casbin
import pytest
from casbin.persist.adapters.string_adapter import StringAdapter
from httpx import ASGITransport, AsyncClient

from app.db.deps import get_db
from app.domains.experiments.domain.study_release import STUDY_INVESTIGATION_ID
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor
from migrations.data.casbin_policy_seed import _CAPABILITY_POLICIES

RESEARCHER = uuid.UUID(int=811)


@pytest.mark.asyncio
async def test_a_server_without_the_imported_study_says_so(db, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    policy = [f"p, {role}, {obj}, {act}, allow" for role, obj, act in _CAPABILITY_POLICIES]
    policy.append(f"g, {RESEARCHER}, researcher")
    enforcer = casbin.Enforcer(authz.MODEL_PATH, StringAdapter("\n".join(policy)))

    async def _enforcer() -> casbin.Enforcer:
        return enforcer

    async def _db():  # type: ignore[no-untyped-def]
        yield db

    monkeypatch.setattr(authz, "get_enforcer", _enforcer)
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: Actor(
        role="research_manager", auth_id=f"code|{RESEARCHER}", teacher_id=RESEARCHER, email=None
    )
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/experiments/investigations/published-study")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {"investigation_id": STUDY_INVESTIGATION_ID, "imported": False}
