"""Characterization tests for cross-tenant isolation on the experiments API.

Threat model
============

Teachers are tenants. Each ``teacher`` owns a set of ``teacher_workspaces``.
A teacher MUST NOT be able to read another teacher's experiments through any
``/experiments/{...}`` route.

The ``research_manager`` role is intentionally cross-tenant (the researcher
who oversees the study sees every workspace). It is NOT the threat surface.

Today's gap (verified ``2026-06-07`` on commit ``95c49a0``)
==========================================================

The per-id getters in ``app/domains/experiments/api/routes.py`` take no
``Actor`` dependency at all:

- ``GET /experiments/{experiment_id}``           (line 295)
- ``GET /experiments/{experiment_id}/story``     (line 275)
- ``GET /experiments/{experiment_id}/c4-governance/summary`` (line 244)
- ``...`` and siblings

Any caller — including anonymous — can pass any ``experiment_id`` and read
the row. The application service (``ExperimentApplicationService.get_experiment``)
takes only ``experiment_id``; the repository filter is purely by id; no
workspace scoping is enforced anywhere on the path.

This file pins that gap in code. When isolation is fixed, the tests below
flip from failing to green. They are read-only (no DB writes) so they are
safe to run against the dev Postgres without test-DB isolation.

Operational notes
=================

Requires the backend running at ``PTT_TEST_BACKEND_URL`` (defaults to
``http://localhost:8000``) with the seeded teachers + experiments. The
research-manager (``uncle-tosin``) is used only to *discover* an experiment
id to attack — every actual assertion is run from the non-owning teacher's
perspective.
"""

from __future__ import annotations

import os

import httpx
import pytest

BASE_URL: str = os.environ.get("PTT_TEST_BACKEND_URL", "http://localhost:8000")
TIMEOUT_S: float = 10.0

# Seeded teachers in dev DB (verified 2026-06-07 — see `teachers` table).
RESEARCH_MANAGER_CODE: str = "uncle-tosin"
NON_OWNER_TEACHER_CODE: str = "aunty-blessing"


def _hdr(code: str | None) -> dict[str, str]:
    return {"x-teacher-code": code} if code else {}


def _discover_experiment_id() -> str:
    """Use the research-manager (cross-tenant by design) to find ONE experiment id.

    This is the *attack target* — never the actor performing the assertion.
    """
    resp = httpx.get(
        f"{BASE_URL}/experiments",
        headers=_hdr(RESEARCH_MANAGER_CODE),
        timeout=TIMEOUT_S,
    )
    resp.raise_for_status()
    rows = resp.json()
    if not rows:
        pytest.skip("dev DB has no experiments seeded; cannot exercise the isolation gap")
    return str(rows[0]["experiment_id"])


@pytest.fixture(scope="module")
def target_experiment_id() -> str:
    return _discover_experiment_id()


def test_experiment_byid_rejects_anonymous(target_experiment_id: str) -> None:
    """GET /experiments/{id} with no auth header must NOT return data.

    Today: returns 200 with the experiment row. After fix: 401 or 403.
    """
    resp = httpx.get(
        f"{BASE_URL}/experiments/{target_experiment_id}",
        timeout=TIMEOUT_S,
    )
    assert resp.status_code in (401, 403, 404), (
        f"GET /experiments/{{id}} is wide open to anonymous callers — got "
        f"{resp.status_code}. The route has no Actor dependency."
    )


def test_experiment_byid_rejects_non_owner_teacher(target_experiment_id: str) -> None:
    """A teacher who does NOT own the workspace must not read the experiment.

    Today: any teacher_code returns 200 with the row. After fix: 403 or 404
    (404 is preferable — it doesn't leak existence).
    """
    resp = httpx.get(
        f"{BASE_URL}/experiments/{target_experiment_id}",
        headers=_hdr(NON_OWNER_TEACHER_CODE),
        timeout=TIMEOUT_S,
    )
    assert resp.status_code in (403, 404), (
        f"GET /experiments/{{id}} returned {resp.status_code} to a teacher who "
        f"does not own the workspace. Per-id getters must scope by actor."
    )


def test_experiment_story_rejects_anonymous(target_experiment_id: str) -> None:
    """Sibling per-id route: /story has the same gap and must close together."""
    resp = httpx.get(
        f"{BASE_URL}/experiments/{target_experiment_id}/story",
        timeout=TIMEOUT_S,
    )
    assert resp.status_code in (401, 403, 404), (
        f"GET /experiments/{{id}}/story is wide open to anonymous callers — got {resp.status_code}."
    )


def test_experiment_story_rejects_non_owner_teacher(target_experiment_id: str) -> None:
    resp = httpx.get(
        f"{BASE_URL}/experiments/{target_experiment_id}/story",
        headers=_hdr(NON_OWNER_TEACHER_CODE),
        timeout=TIMEOUT_S,
    )
    assert resp.status_code in (403, 404), (
        f"GET /experiments/{{id}}/story returned {resp.status_code} to a teacher "
        f"who does not own the workspace."
    )


def test_research_manager_can_still_read_byid(target_experiment_id: str) -> None:
    """Cross-tenant access remains LEGITIMATE for the research-manager role.

    The fix must not over-correct: research-manager sees everything by design.
    """
    resp = httpx.get(
        f"{BASE_URL}/experiments/{target_experiment_id}",
        headers=_hdr(RESEARCH_MANAGER_CODE),
        timeout=TIMEOUT_S,
    )
    assert resp.status_code == 200, (
        f"research-manager must retain cross-tenant read; got {resp.status_code}"
    )
