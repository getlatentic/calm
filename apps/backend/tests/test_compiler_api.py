from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.db.deps import get_db
from app.domains.compiler.deps import get_compiler_job_runner
from app.domains.compiler.models.compiler import CompilerJob, TutoringPack
from app.domains.plans.models.plans import PlanVersion
from app.main import app

client = TestClient(app)


class DummyRunner:
    async def run(self, db, job, max_retries=1, status_callback=None):
        job.status = "succeeded"
        job.pack_id = "PK-TEST"
        if status_callback:
            status_callback(job)
        return job


class FakeQuery:
    def __init__(self, model, plan_version=None, pack=None, job=None):
        self.model = model
        self.plan_version = plan_version
        self.pack = pack
        self.job = job

    def filter(self, *args, **kwargs):
        return self

    def one_or_none(self):
        if self.model is PlanVersion:
            return self.plan_version
        if self.model is TutoringPack:
            return self.pack
        if self.model is CompilerJob:
            return self.job
        return None

    def one(self):
        result = self.one_or_none()
        if result is None:
            raise ValueError("not found")
        return result

    def first(self):
        return self.one_or_none()

    def order_by(self, *args, **kwargs):
        return self


class FakeSession:
    def __init__(self, plan_version=None, pack=None, job=None):
        self.plan_version = plan_version
        self.pack = pack
        self.job = job

    def query(self, model):
        return FakeQuery(model, self.plan_version, self.pack, self.job)

    def add(self, instance):
        if isinstance(instance, CompilerJob):
            self.job = instance
        if isinstance(instance, TutoringPack):
            self.pack = instance

    def commit(self):
        return None

    def refresh(self, instance):
        return instance


def _override_db(plan_version=None, pack=None, job=None):
    def _fake_db():
        yield FakeSession(plan_version=plan_version, pack=pack, job=job)

    return _fake_db


def test_create_compiler_job_sync_success():
    plan_version = SimpleNamespace(version_id="LPV-123", status="approved", plan_ir_json={})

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
    plan_version = SimpleNamespace(version_id="LPV-123", status="draft", plan_ir_json={})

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

    response = client.get("/compiler/packs/PK-TEST")
    assert response.status_code == 200
    body = response.json()
    assert body["pack_id"] == "PK-TEST"

    app.dependency_overrides.clear()
