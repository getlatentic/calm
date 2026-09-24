"""Two pipeline versions of the revision pack, one stored specification injected into both.

v1 is the code Part 1's packs were generated with and must send exactly what it sent; v2 is
the current code and must send what Part 2's personalisation run sent. The specification
is data and is the same for both.
"""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

import pytest

from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.specifications.seed import seed_specification
from app.domains.artefacts.types.post_class_review_pack.domain.pipeline import (
    CURRENT_PIPELINE,
    ReviewPackPipeline,
)
from app.domains.experiments.domain.types import ConditionCode
from experiments.h1_condition_eval.fingerprints import material_digests
from scripts.prompt_snapshots import SERVED_DIR
from scripts.prompt_snapshots.render import served_snapshot_text, snapshot_name
from scripts.prompt_snapshots.served import served_arm

EVALUATED_DIR = Path("tests/snapshots/prompts/evaluated")
EVALUATED = EVALUATED_DIR / "part-1" / "first-turn-messages.json"
STUDY_RUN = Path("experiments/h1_condition_eval/runs/c0c3-prism-objective")
BASE = (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3)
PACK = seed_specification(ArtefactType.POST_CLASS_REVIEW_PACK)


def test_the_current_pipeline_is_v2() -> None:
    assert CURRENT_PIPELINE is ReviewPackPipeline.V2


@pytest.mark.parametrize("condition", BASE, ids=lambda c: c.value)
def test_v1_sends_the_evaluated_first_turn_byte_for_byte(condition: ConditionCode) -> None:
    evaluated = json.loads(EVALUATED.read_text(encoding="utf-8"))[condition.value]

    arm = served_arm(condition, PACK, ReviewPackPipeline.V1)

    assert arm.messages == evaluated


@pytest.mark.parametrize("condition", BASE, ids=lambda c: c.value)
def test_v2_sends_the_committed_current_first_turn(condition: ConditionCode) -> None:
    arm = served_arm(condition, PACK, ReviewPackPipeline.V2)

    assert served_snapshot_text(arm) == (SERVED_DIR / snapshot_name(arm)).read_text()


def test_the_versions_differ_only_where_the_code_changed() -> None:
    """Same instructions and the same injected brief; only the tool list differs.

    The tool roster reaches the model in the user message, so that is where v2's
    markdown note appears and the only place the two versions part.
    """
    v1 = served_arm(ConditionCode.C3, PACK, ReviewPackPipeline.V1).messages
    v2 = served_arm(ConditionCode.C3, PACK, ReviewPackPipeline.V2).messages
    requirement = PACK.requirements[0]

    assert v1[0]["content"] == v2[0]["content"]
    assert "never HTML" in v2[1]["content"] and "never HTML" not in v1[1]["content"]
    assert requirement in v1[1]["content"] and requirement in v2[1]["content"]


def test_v1_reproduces_every_prompt_input_the_study_fingerprinted() -> None:
    """The study recorded a digest of each prompt input; v1 must match them all.

    ``arm.sampling`` is excluded: it is the decoding configuration, not prompt text.
    """
    arm = json.loads((STUDY_RUN / "run.json").read_text())["arm"]
    recorded = json.loads((STUDY_RUN / "fingerprint.json").read_text())["inputs"]
    v1 = material_digests(
        arm["model"],
        arm["generator"],
        arm["repair"],
        arm["signatures"],
        arm["note_source"],
        arm["figures"],
        context_variant=arm["context_variant"],
        pipeline=ReviewPackPipeline.V1,
    )

    differing = sorted(key for key in recorded if recorded[key] != v1.get(key))

    assert differing == ["arm.sampling"]


def test_a_pack_records_its_specification_revision_and_pipeline() -> None:
    from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (  # noqa: E501
        StudentPackGenerationService,
    )

    service = StudentPackGenerationService(
        base_generator=object(),  # type: ignore[arg-type]
        learner_personaliser=object(),  # type: ignore[arg-type]
        pipeline=ReviewPackPipeline.V1,
    )

    assert service._provenance(PACK) == {
        "specification": {"kind": "post_class_review_pack", "revision": 1},
        "pipeline": "v1",
    }


def test_the_route_takes_the_pipeline_version() -> None:
    from fastapi.routing import APIRoute

    from app.main import app

    route = next(
        r
        for r in app.routes
        if isinstance(r, APIRoute) and r.path == "/artefacts/post-class-review-packs/base"
    )
    assert "pipeline" in {param.name for param in route.dependant.query_params}


def test_the_pipelines_render_without_a_model() -> None:
    """Rendering only ever records; it never reaches a provider."""
    arms = asyncio.run(asyncio.to_thread(lambda: served_arm(ConditionCode.C0)))
    assert arms.messages


@pytest.mark.asyncio
async def test_v1_with_the_database_specification_sends_the_evaluated_first_turn(db) -> None:
    """The app's path: the pack specification read from the database, injected into v1."""
    from app.domains.artefacts.core.infrastructure.specifications import (
        SqlAlchemyMaterialSpecifications,
    )
    from data_migrations.material_specification_seed import seed_material_specifications

    connection = await db.connection()
    await connection.run_sync(seed_material_specifications)
    stored = await SqlAlchemyMaterialSpecifications().current(
        db, ArtefactType.POST_CLASS_REVIEW_PACK
    )
    evaluated = json.loads(EVALUATED.read_text(encoding="utf-8"))

    for condition in BASE:
        arm = await asyncio.to_thread(served_arm, condition, stored, ReviewPackPipeline.V1)
        assert arm.messages == evaluated[condition.value], condition.value


def test_v1_validation_sends_part_1s_critic_and_repair_calls() -> None:
    from scripts.prompt_snapshots.finalise import critic_and_repair_messages

    recorded = json.loads((EVALUATED_DIR / "part-1" / "critic-and-repair.json").read_text())

    assert critic_and_repair_messages(ReviewPackPipeline.V1) == recorded


def test_v2_validation_sends_part_2s_critic_and_repair_calls() -> None:
    from scripts.prompt_snapshots.finalise import critic_and_repair_messages

    recorded = json.loads((EVALUATED_DIR / "part-2" / "critic-and-repair.json").read_text())

    assert critic_and_repair_messages(ReviewPackPipeline.V2) == recorded


def test_p1_sends_part_2s_personalisation_call() -> None:
    from scripts.prompt_snapshots.arms import personalisation_arm

    recorded = json.loads((EVALUATED_DIR / "part-2" / "personalise-messages.json").read_text())
    arm = personalisation_arm(ConditionCode.P1)

    assert arm.call is not None
    assert arm.call.messages() == recorded["P1"]
