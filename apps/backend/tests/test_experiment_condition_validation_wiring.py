"""C3/P1 validation runs on a succeeded condition run and persists the result.

Exercises ExperimentApplicationService._validate_condition_run with a stub
repository (no DB), proving the rendered manifest is validated against the run's
stored ConditionProfile and that validation_result_json is set.
"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.domains.experiments.application.service import ExperimentApplicationService
from app.domains.experiments.domain import ConditionCode, ExecutionStatus, profile_for
from app.domains.experiments.infrastructure.models import ExperimentConditionRun


def _run(condition_code: ConditionCode, *, artefact_id: str | None, focal_case_db_id=None):
    return ExperimentConditionRun(
        experiment_condition_run_id=f"ECR-{condition_code.value}",
        execution_db_id=None,
        focal_case_db_id=focal_case_db_id,
        hypothesis=profile_for(condition_code).hypothesis.value,
        condition_code=condition_code.value,
        learner_id=None,
        artefact_plan_id=None,
        artefact_build_job_id="ABJ-1",
        artefact_id=artefact_id,
        status=ExecutionStatus.SUCCEEDED.value,
        error_message=None,
        condition_profile_json=profile_for(condition_code).to_json(),
        model_name="m",
    )


class _StubRepo:
    def __init__(self, manifests: dict[str, dict]) -> None:
        self._manifests = manifests

    async def get_artefact(self, db, artefact_id):
        manifest = self._manifests.get(artefact_id)
        if manifest is None:
            return None
        return SimpleNamespace(manifest_json=manifest)


def _manifest(objective_ids, section_ids, references):
    return {
        "lesson_plan_objectives": [{"lesson_objective_id": o} for o in objective_ids],
        "steps": [{"step_id": s, "lesson_objective_id": s} for s in section_ids],
        "references": references,
    }


@pytest.mark.asyncio
async def test_c3_validation_persisted_on_success():
    svc = ExperimentApplicationService(
        repository=_StubRepo(
            {
                "AR-c3": _manifest(["lop01", "lop02"], ["lop01", "lop02"], ["ref"]),
            }
        )
    )
    run = _run(ConditionCode.C3, artefact_id="AR-c3")
    await svc._validate_condition_run(None, run, [run])
    assert run.validation_result_json is not None
    assert run.validation_result_json["passed"] is True
    checks = {c["check"] for c in run.validation_result_json["checks"]}
    assert "objective_coverage" in checks


@pytest.mark.asyncio
async def test_c3_validation_records_failure():
    svc = ExperimentApplicationService(
        repository=_StubRepo(
            {
                "AR-c3": _manifest(["lop01", "lop02"], ["lop01"], []),  # missing coverage + no refs
            }
        )
    )
    run = _run(ConditionCode.C3, artefact_id="AR-c3")
    await svc._validate_condition_run(None, run, [run])
    assert run.validation_result_json["passed"] is False


@pytest.mark.asyncio
async def test_p1_validation_uses_base_pack_from_p0_run():
    svc = ExperimentApplicationService(
        repository=_StubRepo(
            {
                "AR-p0": _manifest(["lop01", "lop02"], ["lop01", "lop02"], ["ref"]),
                "AR-p1": _manifest(["lop01"], ["lop01"], ["ref"]),  # dropped lop02
            }
        )
    )
    p0 = _run(ConditionCode.P0, artefact_id="AR-p0", focal_case_db_id="FC-1")
    p1 = _run(ConditionCode.P1, artefact_id="AR-p1", focal_case_db_id="FC-1")
    await svc._validate_condition_run(None, p1, [p0, p1])
    preservation = next(
        c for c in p1.validation_result_json["checks"] if c["check"] == "objective_preservation"
    )
    assert preservation["passed"] is False


@pytest.mark.asyncio
async def test_validation_skipped_for_non_validating_condition():
    svc = ExperimentApplicationService(
        repository=_StubRepo({"AR-c0": _manifest(["lop01"], ["lop01"], [])})
    )
    run = _run(ConditionCode.C0, artefact_id="AR-c0")
    await svc._validate_condition_run(None, run, [run])
    # C0 has no validation policy -> nothing persisted
    assert run.validation_result_json is None
