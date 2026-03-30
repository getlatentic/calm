from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.db.deps import get_db
from app.domains.compiler.deps import get_compiler_job_runner
from app.domains.compiler.models.compiler import CompilerJob, StudyPack
from app.main import app

client = TestClient(app)


class DummyRunner:
    async def run(self, db, job, max_retries=1, status_callback=None):
        job.status = "succeeded"
        job.pack_id = "PK-TEST"
        if status_callback:
            status_callback(job)
        return job


class FakeScalars:
    def __init__(self, result):
        self._result = result

    def first(self):
        return self._result

    def all(self):
        return [self._result] if self._result else []


class FakeResult:
    def __init__(self, result):
        self._result = result

    def scalars(self):
        return FakeScalars(self._result)

    def first(self):
        return self._result


class FakeSession:
    def __init__(self, plan_version=None, pack=None, job=None):
        self.plan_version = plan_version
        self.pack = pack
        self.job = job

    async def execute(self, stmt):
        # Determine which model is being queried from the statement
        stmt_str = str(stmt)
        if "plan_versions" in stmt_str:
            return FakeResult(self.plan_version)
        if "study_packs" in stmt_str:
            return FakeResult(self.pack)
        if "compiler_jobs" in stmt_str:
            return FakeResult(self.job)
        return FakeResult(None)

    def add(self, instance):
        if isinstance(instance, CompilerJob):
            self.job = instance
        if isinstance(instance, StudyPack):
            self.pack = instance

    async def commit(self):
        pass

    async def refresh(self, instance):
        pass


def _override_db(plan_version=None, pack=None, job=None):
    async def _fake_db():
        yield FakeSession(plan_version=plan_version, pack=pack, job=job)

    return _fake_db


def test_create_compiler_job_sync_success():
    plan_version = SimpleNamespace(version_id="LPV-123", status="approved", session_plan={})

    app.dependency_overrides[get_db] = _override_db(plan_version=plan_version)
    app.dependency_overrides[get_compiler_job_runner] = lambda: DummyRunner()

    response = client.post(
        "/compiler/jobs",
        json={"plan_version_id": "LPV-123", "run_sync": True},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "succeeded"
    assert body["pack_id"] == "PK-TEST"

    app.dependency_overrides.clear()


def test_create_compiler_job_requires_approval():
    plan_version = SimpleNamespace(version_id="LPV-123", status="draft", session_plan={})

    app.dependency_overrides[get_db] = _override_db(plan_version=plan_version)
    app.dependency_overrides[get_compiler_job_runner] = lambda: DummyRunner()

    response = client.post(
        "/compiler/jobs",
        json={"plan_version_id": "LPV-123", "run_sync": True},
    )

    assert response.status_code == 409

    app.dependency_overrides.clear()


def test_get_pack_success():
    pack = SimpleNamespace(
        pack_id="PK-TEST",
        plan_version_id="LPV-123",
        student_id=None,
        program_id=None,
        manifest_json={"pack_id": "PK-TEST"},
        artifact_refs=None,
        created_at=None,
    )

    app.dependency_overrides[get_db] = _override_db(pack=pack)

    response = client.get("/compiler/study-packs/PK-TEST")
    assert response.status_code == 200
    body = response.json()
    assert body["pack_id"] == "PK-TEST"

    app.dependency_overrides.clear()
