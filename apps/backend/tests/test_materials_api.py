"""Materials of every type through one interface: find, read, generate, revise, approve."""

from __future__ import annotations

from datetime import datetime, timezone

import pytest
from fastapi.routing import APIRoute
from sqlalchemy import select, text

from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyMaterialSpecifications,
)
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.materials.application.catalogue import MaterialCatalogue
from app.domains.materials.application.errors import MaterialError
from app.domains.materials.application.materials import MaterialService
from app.domains.materials.domain.types import Level, MaterialType
from app.domains.materials.infrastructure.records import ClassTestItems, SqlAlchemyMaterialRecords
from app.domains.materials.infrastructure.review import AssessmentRelease, LifecycleApprover
from data_migrations.material_specification_seed import seed_material_specifications

PLAN = "LPV-M1"


class _Generator:
    def __init__(self, material_id: str) -> None:
        self.material_id = material_id
        self.calls: list[tuple[str, Level, str | None]] = []

    async def generate(
        self, db, *, plan_version_id: str, level: Level, pipeline: str | None
    ) -> str:  # type: ignore[no-untyped-def]
        self.calls.append((plan_version_id, level, pipeline))
        return self.material_id


class _Revisions:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str]] = []

    async def revise(
        self, db, *, stored_type, subject_id, feedback, requested_by
    ) -> RevisionRecord:  # type: ignore[no-untyped-def]
        self.calls.append((stored_type, subject_id))
        return RevisionRecord(1, feedback, "Changed it.", None, datetime.now(timezone.utc))

    async def history(self, db, *, stored_type, subject_id) -> list[RevisionRecord]:  # type: ignore[no-untyped-def]
        return []


def _service(
    revisions: _Revisions | None = None, generator: _Generator | None = None
) -> MaterialService:
    generator = generator or _Generator("AT-pack")
    return MaterialService(
        records=SqlAlchemyMaterialRecords(),
        questions=ClassTestItems(),
        generators={material_type: generator for material_type in MaterialType},
        approver=LifecycleApprover(),
        release=AssessmentRelease(),
        approvals=ArtefactRepository(),
        revisions=revisions or _Revisions(),
    )


def _artefact(
    artefact_id: str, kind: str, *, scope: str = "class_level", student: str | None = None
) -> Artefact:
    return Artefact(
        artefact_id=artefact_id,
        artefact_type=kind,
        scope=scope,
        plan_version_id=PLAN,
        student_id=student,
        manifest={"steps": []},
        artefact_refs={"specification": {"kind": kind, "revision": 1}, "pipeline": "2026-08-25"},
        review_status=ArtefactReviewStatus.PENDING,
    )


async def _seed(db) -> None:  # type: ignore[no-untyped-def]
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    db.add_all(
        [
            PlanVersion(
                version_id=PLAN,
                plan_id="P-M1",
                source_type="experiment_manual",
                session_plan={"lesson_plan_objectives": []},
                status=PlanVersionStatus.DRAFT,
            ),
            _artefact("AT-pack", "post_class_review_pack"),
            _artefact(
                "AT-learner", "post_class_review_pack", scope="learner_level", student="ST-1"
            ),
            _artefact("AT-test", "diagnostic"),
            _artefact("AT-note", "lesson_note_draft"),
            _artefact("AT-plan", "lesson_plan"),
            ExitTicketItem(
                subtopic_id="sub",
                plan_version_id=PLAN,
                lesson_objective_id="lop01",
                stem="2 + 3 × 4 = ?",
                correct_option="B",
                options={"A": "20", "B": "14", "C": "24", "D": "9"},
                difficulty="easy",
            ),
        ]
    )
    await db.flush()


def test_types_is_routed_before_a_material_id() -> None:
    from app.main import app

    paths = [route.path for route in app.routes if isinstance(route, APIRoute)]
    assert paths.index("/materials/types") < paths.index("/materials/{material_id}")
    assert "/artefacts/materials" not in paths


@pytest.mark.asyncio
async def test_find_returns_materials_only_and_filters_by_type_level_and_learner(db) -> None:
    await _seed(db)
    service = _service()

    everything = {r.material_id for r in await service.find(db, plan_version_id=PLAN)}
    packs = await service.find(db, plan_version_id=PLAN, type=MaterialType.REVISION_PACK)
    learners = await service.find(db, plan_version_id=PLAN, level=Level.LEARNER, student_id="ST-1")

    assert everything == {"AT-pack", "AT-learner", "AT-test", "AT-note"}
    assert {r.material_id for r in packs} == {"AT-pack", "AT-learner"}
    assert [r.material_id for r in learners] == ["AT-learner"]
    assert packs[0].provenance == {
        "specification": {"kind": "post_class_review_pack", "revision": 1},
        "pipeline": "2026-08-25",
    }
    with pytest.raises(MaterialError) as not_a_material:
        await service.get(db, "AT-plan")
    assert not_a_material.value.status_code == 404


@pytest.mark.asyncio
async def test_a_class_tests_content_is_its_questions(db) -> None:
    await _seed(db)

    material = await _service().get(db, "AT-test")

    assert material.record.type is MaterialType.CLASS_TEST
    assert [item["stem"] for item in material.content["items"]] == ["2 + 3 × 4 = ?"]


@pytest.mark.asyncio
async def test_generation_goes_to_the_types_generator_and_pipelines_are_the_packs(db) -> None:
    await _seed(db)
    generator = _Generator("AT-pack")
    service = _service(generator=generator)

    made = await service.generate(
        db,
        plan_version_id=PLAN,
        type=MaterialType.REVISION_PACK,
        level=Level.CLASS,
        pipeline="2026-08-25",
    )

    assert made.record.material_id == "AT-pack"
    assert generator.calls == [(PLAN, Level.CLASS, "2026-08-25")]
    with pytest.raises(MaterialError) as not_a_pack:
        await service.generate(
            db,
            plan_version_id=PLAN,
            type=MaterialType.CLASS_TEST,
            level=Level.CLASS,
            pipeline="2026-08-25",
        )
    assert not_a_pack.value.status_code == 422


@pytest.mark.asyncio
async def test_approving_keeps_the_approval_and_sends_a_class_test_to_students(db) -> None:
    await _seed(db)
    service = _service()

    await service.approve(db, material_id="AT-note", expected_version=1, approved_by="Teacher One")
    await service.approve(db, material_id="AT-test", expected_version=1, approved_by="Teacher One")

    note_approvals = await service.approvals(db, "AT-note")
    assert [(a.approved_version, a.approved_by) for a in note_approvals] == [(1, "Teacher One")]
    released = (
        await db.execute(
            select(PlanVersion.assessment_released_by).where(PlanVersion.version_id == PLAN)
        )
    ).scalar_one()
    assert released == "Teacher One"


@pytest.mark.asyncio
async def test_a_class_test_is_revised_by_its_plan_version_and_becomes_a_new_version(db) -> None:
    await _seed(db)
    revisions = _Revisions()
    service = _service(revisions=revisions)

    await service.revise(db, material_id="AT-test", feedback="Harder numbers.", requested_by="T")
    await service.revise(db, material_id="AT-note", feedback="Shorter.", requested_by="T")

    assert revisions.calls == [("diagnostic", PLAN), ("lesson_note_draft", "AT-note")]
    revised = await service.record(db, "AT-test")
    assert (revised.version, revised.review_status) == (2, "pending")


@pytest.mark.asyncio
async def test_a_class_test_already_sent_to_students_is_not_revised(db) -> None:
    await _seed(db)
    service = _service()
    await service.approve(db, material_id="AT-test", expected_version=1, approved_by="Teacher One")

    with pytest.raises(MaterialError) as sent:
        await service.revise(db, material_id="AT-test", feedback="Change it.", requested_by="T")
    assert sent.value.status_code == 409


@pytest.mark.asyncio
async def test_a_spec_revision_is_added_as_the_next_and_an_invalid_one_is_refused(db) -> None:
    connection = await db.connection()
    await connection.run_sync(seed_material_specifications)
    catalogue = MaterialCatalogue(SqlAlchemyMaterialSpecifications())
    current = await catalogue.current(db, MaterialType.LESSON_NOTE_DRAFT)

    added = await catalogue.add(
        db,
        MaterialType.LESSON_NOTE_DRAFT,
        {**current.to_record(), "requirements": ["Keep it to one page per step."]},
        "Researcher",
    )

    assert added.revision == 2
    assert (await catalogue.current(db, MaterialType.LESSON_NOTE_DRAFT)).revision == 2
    assert [
        spec.revision for spec in await catalogue.history(db, MaterialType.LESSON_NOTE_DRAFT)
    ] == [1, 2]
    assert [t.value for t, _ in await catalogue.types(db)] == sorted(t.value for t in MaterialType)
    with pytest.raises(MaterialError) as invalid:
        await catalogue.add(
            db,
            MaterialType.LESSON_NOTE_DRAFT,
            {**current.to_record(), "levels": ["class_level", "learner_level"], "adaptable": []},
            "Researcher",
        )
    assert invalid.value.status_code == 422


@pytest.mark.asyncio
async def test_research_condition_runs_are_not_a_lessons_materials_but_c4_is(db) -> None:
    import uuid

    from app.domains.experiments.domain.types import ConditionRunStatus
    from app.domains.experiments.infrastructure.models import ExperimentConditionRun

    await _seed(db)
    for run_id, condition in (("ECR-c0", "C0"), ("ECR-c4", "C4")):
        db.add(
            ExperimentConditionRun(
                experiment_condition_run_id=run_id,
                execution_db_id=uuid.uuid4(),
                hypothesis="H1",
                condition_code=condition,
                status=ConditionRunStatus.SUCCEEDED,
            )
        )
    research = _artefact("AT-c0", "post_class_review_pack")
    research.experiment_condition_run_id = "ECR-c0"
    reviewed = _artefact("AT-c4", "post_class_review_pack")
    reviewed.experiment_condition_run_id = "ECR-c4"
    db.add_all([research, reviewed])
    await db.flush()
    service = _service()

    packs = {r.material_id for r in await service.find(db, type=MaterialType.REVISION_PACK)}

    assert "AT-c4" in packs and "AT-c0" not in packs
    with pytest.raises(MaterialError):
        await service.get(db, "AT-c0")
