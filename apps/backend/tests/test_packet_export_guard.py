"""Regression: re-export must protect REAL expert ratings, not synthetic dry-run ones.

A re-export replaces the stale packet set and cascades the delete to the packets'
ratings. Synthetic dry-run raters have ``user_id IS NULL`` (disposable); real
onboarded raters have ``user_id`` set, and their ratings must never be silently
destroyed. ``count_real_ratings_for_packets`` is the guard that distinguishes them
(``export_packets`` raises 409 when it returns > 0). Runs against the MySQL test DB.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import func, select, text

from app.domains.evaluation.infrastructure.models import (
    EvaluationPacket,
    EvaluationRater,
    EvaluationRating,
)
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.packet_export_service import (
    PacketExportApplicationService,
)
from app.domains.experiments.domain import ExecutionStatus, PacketStatus
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository

pytestmark = pytest.mark.asyncio


def _rater(*, real: bool) -> EvaluationRater:
    tag = uuid.uuid4().hex[:8]
    return EvaluationRater(
        rater_id=f"EVR-{tag}",
        display_name=f"{'real' if real else 'syn'}-{tag}",
        user_id=uuid.uuid4() if real else None,  # real raters are bound to a user
    )


async def _rating(db, packet: EvaluationPacket, rater: EvaluationRater) -> None:
    db.add(rater)
    await db.flush()
    db.add(
        EvaluationRating(
            rating_id=f"RT-{uuid.uuid4().hex[:8]}",
            evaluation_packet_db_id=packet.id,
            rater_db_id=rater.id,
            hypothesis="H1",
            overall_score=4.0,
            rubric_scores={},
        )
    )
    await db.flush()


async def _seed_packet(db) -> EvaluationPacket:
    # FK checks off: execution_db_id's target is irrelevant to the guard query.
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    packet = EvaluationPacket(
        evaluation_packet_id=f"ECR-{uuid.uuid4().hex[:8]}",
        execution_db_id=uuid.uuid4(),
        packet_code=f"PKT-{uuid.uuid4().hex[:8]}",
        hypothesis="H1",
        status=PacketStatus.READY.value,
        primary_condition_run_id="run-x",
        condition_run_ids=["run-x"],
    )
    db.add(packet)
    await db.flush()
    return packet


async def test_guard_counts_only_real_rater_ratings(db) -> None:
    packet = await _seed_packet(db)
    await _rating(db, packet, _rater(real=True))
    await _rating(db, packet, _rater(real=False))  # synthetic — must be ignored

    count = await ExperimentRepository(db).count_real_ratings_for_packets(packet_ids=[packet.id])
    assert count == 1


async def test_guard_zero_when_only_synthetic(db) -> None:
    packet = await _seed_packet(db)
    await _rating(db, packet, _rater(real=False))

    count = await ExperimentRepository(db).count_real_ratings_for_packets(packet_ids=[packet.id])
    assert count == 0  # disposable dry-run ratings → re-export stays allowed


async def test_reexport_blocked_end_to_end_when_real_rating_exists(db) -> None:
    """End-to-end P0 regression: ``export_packets`` must refuse to rebuild a stale
    packet set that carries a REAL expert rating, and destroy nothing.

    Seeds an execution + a stale packet set (no condition runs → it can never
    match the execution, so export takes the rebuild path) + a real rating, then
    asserts export raises 409 ``reexport_blocked_expert_ratings_exist`` and leaves
    every packet and rating intact (the guard fires before the delete).
    """
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    tag = uuid.uuid4().hex[:8]
    execution = ExperimentExecution(
        execution_id=f"EXE-{tag}",
        experiment_db_id=uuid.uuid4(),
        hypothesis="H1",
        attempt_number=1,
        status=ExecutionStatus.SUCCEEDED,
    )
    db.add(execution)
    await db.flush()

    packets = [
        EvaluationPacket(
            evaluation_packet_id=f"EPK-{tag}-{i}",
            execution_db_id=execution.id,
            packet_code=f"PKT-{tag}-{i}",
            hypothesis="H1",
            status=PacketStatus.READY.value,
            primary_condition_run_id=f"run-{i}",
            condition_run_ids=[f"run-{i}"],
        )
        for i in range(3)
    ]
    db.add_all(packets)
    await db.flush()

    real_rater = _rater(real=True)
    db.add(real_rater)
    await db.flush()
    db.add(
        EvaluationRating(
            rating_id=f"RT-{tag}",
            evaluation_packet_db_id=packets[0].id,
            rater_db_id=real_rater.id,
            hypothesis="H1",
            overall_score=4.25,
            rubric_scores={},
        )
    )
    await db.flush()

    with pytest.raises(ExperimentApplicationError) as excinfo:
        await PacketExportApplicationService(ExperimentRepository(db)).export_packets(
            db=db, execution_id=execution.execution_id
        )
    assert excinfo.value.status_code == 409
    assert excinfo.value.detail == "reexport_blocked_expert_ratings_exist"

    # The guard fired before any delete — nothing was destroyed.
    surviving_packets = (
        await db.execute(
            select(func.count())
            .select_from(EvaluationPacket)
            .where(EvaluationPacket.execution_db_id == execution.id)
        )
    ).scalar_one()
    surviving_ratings = (
        await db.execute(
            select(func.count())
            .select_from(EvaluationRating)
            .where(EvaluationRating.rater_db_id == real_rater.id)
        )
    ).scalar_one()
    assert surviving_packets == 3
    assert surviving_ratings == 1
