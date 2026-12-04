"""A rater's work queue: every kind of item in one list, still to rate first, a page at a time."""

from __future__ import annotations

import uuid
from typing import Any

import pytest
from calm_study.design.enums import Hypothesis
from httpx import ASGITransport, AsyncClient

from app.domains.evaluation.api.deps import (
    audit_queue_reader,
    packet_queue_dependencies,
    rater_identity_reader,
)
from app.domains.evaluation.application import work_queue as queue_module
from app.domains.evaluation.application.work_queue import WorkKind, work_queue
from app.domains.evaluation.domain.records import RaterIdentity
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor
from app.shared.time import utc_now

pytestmark = pytest.mark.asyncio

_PACKETS = {
    Hypothesis.H1: [
        {
            "evaluation_packet_id": "P-A",
            "packet_code": "L1",
            "candidate_label": "Candidate A",
            "rating": {},
        },
        {
            "evaluation_packet_id": "P-B",
            "packet_code": "L1",
            "candidate_label": "Candidate B",
            "rating": None,
        },
    ],
    Hypothesis.H2: [{"evaluation_packet_id": "P-C", "packet_code": "F1", "rating": None}],
}
_AUDIT = [{"audit_item_id": "AU-1", "objective_text": "Add fractions", "rated": True}]


@pytest.fixture(autouse=True)
def _lanes(monkeypatch: pytest.MonkeyPatch) -> None:
    async def packets(
        _deps: Any, *, hypothesis: Hypothesis, rater_id: str
    ) -> list[dict[str, object]]:
        return _PACKETS[hypothesis]

    async def audits(_reader: Any, *, rater_id: str) -> list[dict[str, object]]:
        return _AUDIT

    monkeypatch.setattr(queue_module, "list_packet_queue", packets)
    monkeypatch.setattr(queue_module, "audit_queue", audits)


async def test_items_to_rate_come_first_each_named_without_unblinding() -> None:
    items = await work_queue(None, None, rater_id="R-1")  # type: ignore[arg-type]

    assert [(item.kind, item.label, item.done) for item in items] == [
        (WorkKind.REVISION_NOTE, "Candidate B · L1", False),
        (WorkKind.LEARNER_COMPARISON, "F1", False),
        (WorkKind.REVISION_NOTE, "Candidate A · L1", True),
        (WorkKind.SOURCE_CHECK, "Add fractions", True),
    ]


async def test_one_kind_keeps_only_its_items() -> None:
    items = await work_queue(None, None, rater_id="R-1", kind=WorkKind.LEARNER_COMPARISON)  # type: ignore[arg-type]

    assert [item.item_id for item in items] == ["P-C"]


_USER = uuid.uuid4()


class _Identities:
    """The rater profile of the signed-in user: ``R-1``."""

    async def rater_identity_for_user(self, *, user_id: uuid.UUID) -> RaterIdentity | None:
        now = utc_now()
        return RaterIdentity(uuid.uuid4(), "R-1", "Rater One", user_id, now, now)


async def _get(role: str, url: str) -> Any:
    app.dependency_overrides[get_actor] = lambda: Actor(
        role=role, auth_id="code|r1", teacher_id=_USER
    )
    app.dependency_overrides[packet_queue_dependencies] = lambda: None
    app.dependency_overrides[audit_queue_reader] = lambda: None
    app.dependency_overrides[rater_identity_reader] = _Identities
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            return await client.get(url)
    finally:
        app.dependency_overrides.clear()


@pytest.fixture(autouse=True)
def _policy_allows(monkeypatch: pytest.MonkeyPatch) -> None:
    async def allow(*_args: object, **_kwargs: object) -> None:
        """The Casbin layer has its own tests in ``test_authz.py``."""

    monkeypatch.setattr(authz, "enforce", allow)


async def test_the_route_pages_the_queue_and_names_the_next_item() -> None:
    response = await _get("rater", "/evaluation/work-queue?rater_id=R-1&page=2&page_size=3")

    second = response.json()
    assert [item["item_id"] for item in second["items"]] == ["AU-1"]
    assert (second["total"], second["to_rate"]) == (4, 2)
    assert second["next_item"]["item_id"] == "P-B"


async def test_a_rater_reads_only_their_own_queue_and_a_manager_reads_any() -> None:
    other_rater = await _get("rater", "/evaluation/work-queue?rater_id=R-2")
    manager = await _get("research_manager", "/evaluation/work-queue?rater_id=R-2")

    assert other_rater.status_code == 403
    assert manager.status_code == 200
