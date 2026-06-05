"""Unit tests for the H1 packet export (experiments service).

June-5 settled design: a teacher-validation-gated condition (C4) is **separate
teacher-governance evidence, not an H1 rater packet**. These prove — without a DB
— that `_export_h1_packets` ships exactly the main comparison conditions (C0-C3)
and never C4, regardless of C4's approval state, and that `_packets_match_execution`
treats the C0-C3 set as the complete current set (so C4 approval never triggers a
re-export). `C4` remains generated/gated; it just does not enter the rater queue.
"""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from typing import cast

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.service import ExperimentApplicationService
from app.domains.experiments.domain.types import Hypothesis
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.profiles import condition_codes

DB = cast(AsyncSession, object())
H1_CODES = [code.value for code in condition_codes(Hypothesis.H1)]


class FakeRepo:
    """Minimal repository: artefact review statuses + a packet sink."""

    def __init__(self, review_status_by_artefact: dict[str, str]) -> None:
        self.review_status_by_artefact = review_status_by_artefact
        self.saved_packets: list[object] | None = None

    async def get_artefact(self, db: AsyncSession, artefact_id: str) -> object | None:
        status = self.review_status_by_artefact.get(artefact_id)
        if status is None:
            return None
        return SimpleNamespace(artefact_id=artefact_id, review_status=status)

    async def save_packets(self, db: AsyncSession, *, packets: list[object]) -> list[object]:
        self.saved_packets = packets
        return packets


def _run(code: str, *, artefact_id: str | None) -> SimpleNamespace:
    return SimpleNamespace(
        experiment_condition_run_id=f"run:{code}",
        condition_code=code,
        artefact_id=artefact_id,
    )


def _all_runs(*, c4_artefact: str | None, c4_status: str | None) -> list[SimpleNamespace]:
    """C0-C3 fully generated/approved; C4 parameterised."""
    runs = [_run(code, artefact_id=f"art:{code}") for code in H1_CODES if code != "C4"]
    runs.append(_run("C4", artefact_id=c4_artefact))
    return runs


def _service(
    review_status_by_artefact: dict[str, str],
) -> tuple[ExperimentApplicationService, FakeRepo]:
    repo = FakeRepo(review_status_by_artefact)
    service = ExperimentApplicationService(repository=cast(ExperimentRepository, repo))
    return service, repo


def test_c4_is_the_only_teacher_gated_h1_condition() -> None:
    service, _ = _service({})
    assert service._h1_condition_is_teacher_gated("C4") is True
    for code in ("C0", "C1", "C2", "C3"):
        assert service._h1_condition_is_teacher_gated(code) is False


@pytest.mark.asyncio
async def test_run_export_state_classifies_each_case() -> None:
    service, _ = _service({"art:C4": "approved"})
    # Ungated, generated -> ready (no artefact lookup needed).
    assert (
        await service._h1_run_export_state(db=DB, run=_run("C2", artefact_id="art:C2")) == "ready"
    )
    # Ungated, not generated -> pending (blocks export).
    assert await service._h1_run_export_state(db=DB, run=_run("C2", artefact_id=None)) == "pending"
    # Gated + approved -> ready.
    assert (
        await service._h1_run_export_state(db=DB, run=_run("C4", artefact_id="art:C4")) == "ready"
    )

    service_pending, _ = _service({"art:C4": "pending"})
    # Gated + built but unapproved -> deferred.
    assert (
        await service_pending._h1_run_export_state(db=DB, run=_run("C4", artefact_id="art:C4"))
        == "deferred"
    )
    # Gated + not built -> deferred (never blocks the ungated set).
    assert (
        await service_pending._h1_run_export_state(db=DB, run=_run("C4", artefact_id=None))
        == "deferred"
    )


@pytest.mark.asyncio
async def test_export_excludes_unapproved_c4_and_ships_c0_to_c3() -> None:
    service, repo = _service({"art:C4": "pending"})
    execution = SimpleNamespace(id=uuid.uuid4(), hypothesis="H1")
    packets = await service._export_h1_packets(
        db=DB,
        execution=cast("object", execution),
        condition_runs=_all_runs(c4_artefact="art:C4", c4_status="pending"),
    )
    exported_codes = {packet.export_refs_json["condition_code"] for packet in packets}
    assert exported_codes == {"C0", "C1", "C2", "C3"}  # C4 is governance, not a packet
    assert repo.saved_packets is not None and len(repo.saved_packets) == 4


@pytest.mark.asyncio
async def test_export_excludes_c4_even_when_approved() -> None:
    # C4 is teacher-governance evidence, never an H1 rater packet — even approved.
    service, repo = _service({"art:C4": "approved"})
    execution = SimpleNamespace(id=uuid.uuid4(), hypothesis="H1")
    packets = await service._export_h1_packets(
        db=DB,
        execution=cast("object", execution),
        condition_runs=_all_runs(c4_artefact="art:C4", c4_status="approved"),
    )
    exported_codes = {packet.export_refs_json["condition_code"] for packet in packets}
    assert exported_codes == {"C0", "C1", "C2", "C3"}


@pytest.mark.asyncio
async def test_packets_match_treats_deferred_c4_as_complete() -> None:
    # With C4 deferred, a 4-packet (C0-C3) export is the *current* complete set:
    # the idempotency check must return True so export is not re-run forever.
    service, _ = _service({"art:C4": "pending"})
    execution = SimpleNamespace(hypothesis="H1")
    runs = _all_runs(c4_artefact="art:C4", c4_status="pending")
    packets = [
        SimpleNamespace(primary_condition_run_id=f"run:{code}") for code in ("C0", "C1", "C2", "C3")
    ]
    assert (
        await service._packets_match_execution(
            db=DB, execution=cast("object", execution), condition_runs=runs, packets=packets
        )
        is True
    )


@pytest.mark.asyncio
async def test_packets_match_true_regardless_of_c4_approval() -> None:
    # C4 is never an H1 packet, so its approval does not make the C0-C3 set stale:
    # the idempotency check stays True (no spurious re-export when C4 is approved).
    service, _ = _service({"art:C4": "approved"})
    execution = SimpleNamespace(hypothesis="H1")
    runs = _all_runs(c4_artefact="art:C4", c4_status="approved")
    packets = [
        SimpleNamespace(primary_condition_run_id=f"run:{code}") for code in ("C0", "C1", "C2", "C3")
    ]
    assert (
        await service._packets_match_execution(
            db=DB, execution=cast("object", execution), condition_runs=runs, packets=packets
        )
        is True
    )


@pytest.mark.asyncio
async def test_packets_match_false_when_ungated_condition_missing() -> None:
    # An ungated condition (C2) not yet generated -> the export is incomplete.
    service, _ = _service({"art:C4": "approved"})
    execution = SimpleNamespace(hypothesis="H1")
    runs = [_run(code, artefact_id=(None if code == "C2" else f"art:{code}")) for code in H1_CODES]
    packets = [
        SimpleNamespace(primary_condition_run_id=f"run:{code}") for code in ("C0", "C1", "C3", "C4")
    ]
    assert (
        await service._packets_match_execution(
            db=DB, execution=cast("object", execution), condition_runs=runs, packets=packets
        )
        is False
    )
