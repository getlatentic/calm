from __future__ import annotations

import asyncio
import importlib.util
import json
from pathlib import Path
from typing import Any, cast

import pytest
import sqlalchemy as sa
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.config import get_database_url
from app.domains.artefacts.types.lesson_plan.domain.types import SessionContext
from app.domains.artefacts.types.lesson_plan.drafting.application.runtime import GeneratedLessonPlan
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import SessionPlan
from app.domains.artefacts.types.lesson_plan.infrastructure import repository
from app.shared.json_types import JsonObject
from data_migrations.lesson_plan_payload_repairs import (
    PlanVersionPayloadSnapshot,
    build_audit_report,
    load_payload_repairs_jsonl,
)

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPAIR_JSONL_PATH = BACKEND_DIR / "docs/data-migrations/lesson_plan_payload_repairs.jsonl"
AUDIT_JSON_PATH = BACKEND_DIR / "docs/data-migrations/lesson_plan_payload_audit.json"
MIGRATION_PATH = BACKEND_DIR / "alembic/versions/20260401_lesson_plan_payload_repairs.py"
LEGACY_TOP_LEVEL_KEYS = {"objectives", "anticipated_misconceptions", "assignment"}
LEGACY_STEP_KEYS = {"type", "items"}


def _load_audit_payload() -> JsonObject:
    return json.loads(AUDIT_JSON_PATH.read_text(encoding="utf-8"))


def _json_rows(value: object) -> list[JsonObject]:
    if not isinstance(value, list):
        return []
    return cast(list[JsonObject], [row for row in value if isinstance(row, dict)])


def _load_migration_module():
    spec = importlib.util.spec_from_file_location(
        "lesson_plan_payload_repairs_migration",
        MIGRATION_PATH,
    )
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _load_live_snapshots() -> list[PlanVersionPayloadSnapshot]:
    engine = create_engine(get_database_url())
    snapshots: list[PlanVersionPayloadSnapshot] = []
    with engine.begin() as connection:
        result = connection.execute(
            text(
                """
                SELECT version_id, plan_id, session_plan
                FROM plan_versions
                ORDER BY created_at, version_id
                """
            )
        )
        for row in result:
            snapshots.append(
                PlanVersionPayloadSnapshot(
                    version_id=str(row.version_id),
                    plan_id=str(row.plan_id),
                    session_plan=row.session_plan or {},
                )
            )
    return snapshots


def _load_live_alembic_version() -> str | None:
    engine = create_engine(get_database_url())
    with engine.begin() as connection:
        return connection.execute(
            text("SELECT version_num FROM alembic_version")
        ).scalar_one_or_none()


def _valid_session_plan() -> JsonObject:
    return {
        "plan_id": "LP-generated",
        "session_id": "SS1-GMATH-T1-W01-S01",
        "subject": "Mathematics (General)",
        "track": "General",
        "grade": "SS1",
        "term": "First Term",
        "week": 1,
        "topic": "Revision and number bases",
        "subtopic": "Place value and number systems",
        "curriculum_objectives": [
            {
                "curriculum_objective_id": "cur_obj01",
                "objective_text": "Convert numbers between common bases",
                "objective_order": 1,
            }
        ],
        "lesson_plan_objectives": [
            {
                "lesson_objective_id": "obj01",
                "objective_text": "Convert numbers between common bases",
                "objective_order": 1,
                "curriculum_objective_id": "cur_obj01",
                "curriculum_objective_text": "Convert numbers between common bases",
                "kc_type": "concept",
                "kc_focus": "convert numbers between common bases",
                "source_form": None,
                "target_form": None,
            }
        ],
        "misconceptions": [],
        "steps": [
            {
                "step_id": "step-intro",
                "step_kind": "intro",
                "instructional_type": None,
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Introduction",
                "content": "Review prior knowledge.",
                "estimated_minutes": 5,
                "mode": None,
                "teacher_activities": [],
                "student_activities": [],
                "blocks": [],
            },
            {
                "step_id": "step-core-01",
                "step_kind": "core",
                "instructional_type": "explain_only",
                "kc_type": "concept",
                "lesson_objective_id": "obj01",
                "title": "Place value",
                "content": "Explain place value.",
                "estimated_minutes": 20,
                "mode": None,
                "teacher_activities": ["Model base conversion."],
                "student_activities": ["Answer guided questions."],
                "blocks": [
                    {
                        "id": "block-exp-01",
                        "type": "explanation",
                        "content": "Explain place value.",
                    }
                ],
            },
            {
                "step_id": "step-evaluation",
                "step_kind": "evaluation",
                "instructional_type": "check",
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Evaluation",
                "content": "Check understanding.",
                "estimated_minutes": 10,
                "mode": None,
                "teacher_activities": [],
                "student_activities": [],
                "blocks": [
                    {
                        "id": "block-eval-01",
                        "type": "practice",
                        "question": "Convert 1010 base 2 to base 10.",
                        "answer": "10",
                        "lesson_objective_id": "obj01",
                    }
                ],
            },
        ],
        "assessments": [],
        "entry_behaviour": [],
        "instructional_materials": [],
        "references": [],
    }


def _assert_no_legacy_payload_keys(session_plan: JsonObject) -> None:
    assert not (LEGACY_TOP_LEVEL_KEYS & set(session_plan))
    steps = session_plan.get("steps")
    assert isinstance(steps, list)
    for step in steps:
        assert isinstance(step, dict)
        assert not (LEGACY_STEP_KEYS & set(step))
        assert step["step_kind"] in {"intro", "core", "evaluation"}


def test_repair_jsonl_rows_validate_against_strict_session_plan() -> None:
    repair_records = load_payload_repairs_jsonl(REPAIR_JSONL_PATH)
    assert repair_records

    version_ids = [record.version_id for record in repair_records]
    assert len(version_ids) == len(set(version_ids))

    for record in repair_records:
        validated = SessionPlan.model_validate(record.repaired_session_plan)
        assert validated.plan_id == record.plan_id
        _assert_no_legacy_payload_keys(record.repaired_session_plan)


def test_repair_jsonl_matches_committed_audit_snapshot() -> None:
    audit_payload = _load_audit_payload()
    audit_invalid_ids = {
        str(row["version_id"]) for row in _json_rows(audit_payload.get("invalid_rows"))
    }
    repair_invalid_ids = {
        record.version_id for record in load_payload_repairs_jsonl(REPAIR_JSONL_PATH)
    }
    assert repair_invalid_ids == audit_invalid_ids


_PAYLOAD_REPAIRS_REVISION = "20260401_plan_payload_repairs"


def _payload_repairs_applied(alembic_version: str) -> bool:
    """True if the payload-repairs migration is at or before the current DB revision.

    The repairs migration cleans stored lesson-plan payloads. Any descendant
    migration (e.g. later schema additions) leaves that cleaned state intact, so
    we check ancestry rather than an exact version match.
    """
    if not alembic_version:
        return False
    if alembic_version == _PAYLOAD_REPAIRS_REVISION:
        return True

    from alembic.config import Config
    from alembic.script import ScriptDirectory

    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(config)
    try:
        ancestry = script.iterate_revisions(alembic_version, "base")
    except Exception:
        return False
    return any(revision.revision == _PAYLOAD_REPAIRS_REVISION for revision in ancestry)


def test_live_db_audit_matches_committed_audit_snapshot() -> None:
    try:
        audit_report = build_audit_report(_load_live_snapshots())
        alembic_version = _load_live_alembic_version()
    except SQLAlchemyError as exc:
        pytest.skip(f"Live lesson-plan audit DB is unavailable: {exc}")

    live_invalid_ids = {
        str(row["version_id"]) for row in _json_rows(audit_report.get("invalid_rows"))
    }
    committed_invalid_ids = {
        str(row["version_id"]) for row in _json_rows(_load_audit_payload().get("invalid_rows"))
    }
    if _payload_repairs_applied(alembic_version):
        assert live_invalid_ids == set()
    else:
        assert live_invalid_ids == committed_invalid_ids


def test_embedded_migration_payload_matches_repair_jsonl() -> None:
    module = _load_migration_module()
    embedded_payload_map = module._load_repaired_session_plans()
    repair_payload_map = {
        record.version_id: record.repaired_session_plan
        for record in load_payload_repairs_jsonl(REPAIR_JSONL_PATH)
    }
    assert embedded_payload_map == repair_payload_map


def test_migration_helper_updates_expected_rows() -> None:
    module = _load_migration_module()
    repair_record = load_payload_repairs_jsonl(REPAIR_JSONL_PATH)[0]
    payload_map = {repair_record.version_id: repair_record.repaired_session_plan}

    engine = create_engine("sqlite+pysqlite:///:memory:")
    metadata = sa.MetaData()
    plan_versions = sa.Table(
        "plan_versions",
        metadata,
        sa.Column("version_id", sa.String(), primary_key=True),
        sa.Column("session_plan", sa.JSON(), nullable=True),
    )
    metadata.create_all(engine)

    with engine.begin() as connection:
        connection.execute(
            plan_versions.insert(),
            [
                {
                    "version_id": repair_record.version_id,
                    "session_plan": {"broken": True},
                },
                {
                    "version_id": "LPV-untouched",
                    "session_plan": {"untouched": True},
                },
            ],
        )

        updated_rows = module._apply_repaired_session_plans(connection, payload_map)
        assert updated_rows == 1

        repaired_row = connection.execute(
            sa.select(plan_versions.c.session_plan).where(
                plan_versions.c.version_id == repair_record.version_id
            )
        ).scalar_one()
        untouched_row = connection.execute(
            sa.select(plan_versions.c.session_plan).where(
                plan_versions.c.version_id == "LPV-untouched"
            )
        ).scalar_one()

    assert repaired_row == repair_record.repaired_session_plan
    assert untouched_row == {"untouched": True}


class _FakeScalars:
    def __init__(self, result: object) -> None:
        self._result = result

    def first(self) -> object:
        return self._result


class _FakeResult:
    def __init__(self, result: object) -> None:
        self._result = result

    def scalars(self) -> _FakeScalars:
        return _FakeScalars(self._result)


class _FakeAsyncSession:
    def __init__(self) -> None:
        self.added: list[object] = []
        self.committed = False

    async def execute(self, _stmt) -> _FakeResult:
        return _FakeResult(None)

    def add(self, instance: object) -> None:
        self.added.append(instance)

    async def commit(self) -> None:
        self.committed = True


def test_persist_plan_version_stores_strict_session_plan(monkeypatch: pytest.MonkeyPatch) -> None:
    generated_session_plan = _valid_session_plan()
    fake_db = _FakeAsyncSession()
    generated = GeneratedLessonPlan(
        session_plan=generated_session_plan,
        run_metadata={"model": "test"},
    )

    issued_ids = iter(["LP-persisted", "LPV-persisted"])
    monkeypatch.setattr(repository, "new_public_id", lambda _prefix: next(issued_ids))

    session_context = SessionContext(
        session_id="SS1-GMATH-T1-W01-S01",
        subject="Mathematics (General)",
        track="General",
        grade="SS1",
        term="First Term",
        week=1,
        day_index=1,
        topic="Revision and number bases",
        subtopic="Place value and number systems",
        duration_minutes=40,
        session_objectives=["Convert numbers between common bases"],
        general_objectives=["Convert numbers between common bases"],
        reference_materials=[],
    )

    plan_version_info = asyncio.run(
        repository.persist_plan_version(
            cast(AsyncSession, fake_db),
            session_context=session_context,
            generation=generated,
            created_by="teacher-1",
        )
    )

    stored_version = cast(Any, fake_db.added[-1])
    expected_session_plan = SessionPlan.model_validate(_valid_session_plan()).model_dump(
        mode="json",
        exclude_none=True,
    )
    expected_session_plan["plan_id"] = "LP-persisted"

    assert fake_db.committed is True
    assert plan_version_info.plan_id == "LP-persisted"
    assert getattr(stored_version, "session_plan") == expected_session_plan
    assert "mode" not in stored_version.session_plan["steps"][0]
    assert generated_session_plan["plan_id"] == "LP-generated"
