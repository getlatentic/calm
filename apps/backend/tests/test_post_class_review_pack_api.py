from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.db.deps import get_db
from app.domains.artefacts.core.deps import get_artefact_job_runner
from app.domains.artefacts.core.infrastructure.models import Artefact, ArtefactBuildJob
from app.main import app

client = TestClient(app)


class DummyRunner:
    async def run(self, db, job, max_retries=1, status_callback=None):
        job.status = "succeeded"
        job.artefact_id = "PK-TEST"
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
        if "artefacts" in stmt_str:
            return FakeResult(self.pack)
        if "artefact_build_jobs" in stmt_str:
            return FakeResult(self.job)
        return FakeResult(None)

    def add(self, instance):
        if isinstance(instance, ArtefactBuildJob):
            self.job = instance
        if isinstance(instance, Artefact):
            self.pack = instance

    async def commit(self):
        pass

    async def refresh(self, instance):
        pass


def _override_db(plan_version=None, pack=None, job=None):
    async def _fake_db():
        yield FakeSession(plan_version=plan_version, pack=pack, job=job)

    return _fake_db


def test_create_artefact_build_job_sync_success():
    plan_version = SimpleNamespace(
        version_id="LPV-123",
        status="approved",
        session_plan={
            "subject": "Mathematics",
            "grade": "SS1",
            "term": "First Term",
            "week": 1,
            "topic": "Number Bases",
            "subtopic": "Binary Conversion",
            "lesson_plan_objectives": [
                {
                    "lesson_objective_id": "obj-1",
                    "objective_text": "Convert binary numbers to base 10",
                }
            ],
            "steps": [
                {
                    "step_id": "step-core",
                    "step_kind": "core",
                    "instructional_type": "explain",
                    "lesson_objective_id": "obj-1",
                    "estimated_minutes": 15,
                }
            ],
        },
    )

    app.dependency_overrides[get_db] = _override_db(plan_version=plan_version)
    app.dependency_overrides[get_artefact_job_runner] = lambda: DummyRunner()

    response = client.post(
        "/artefacts/post-class-review-packs/jobs",
        json={"plan_version_id": "LPV-123", "run_sync": True},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "succeeded"
    assert body["artefact_id"] == "PK-TEST"

    app.dependency_overrides.clear()


def test_create_artefact_build_job_requires_approval():
    plan_version = SimpleNamespace(
        version_id="LPV-123",
        status="draft",
        session_plan={
            "subject": "Mathematics",
            "grade": "SS1",
            "term": "First Term",
            "week": 1,
            "topic": "Number Bases",
            "subtopic": "Binary Conversion",
            "lesson_plan_objectives": [{"lesson_objective_id": "obj-1"}],
            "steps": [
                {
                    "step_id": "step-core",
                    "step_kind": "core",
                    "lesson_objective_id": "obj-1",
                }
            ],
        },
    )

    app.dependency_overrides[get_db] = _override_db(plan_version=plan_version)
    app.dependency_overrides[get_artefact_job_runner] = lambda: DummyRunner()

    response = client.post(
        "/artefacts/post-class-review-packs/jobs",
        json={"plan_version_id": "LPV-123", "run_sync": True},
    )

    assert response.status_code == 409

    app.dependency_overrides.clear()


def test_get_artefact_success():
    pack = SimpleNamespace(
        artefact_id="PK-TEST",
        artefact_type="post_class_review_pack",
        scope="class_level",
        plan_version_id="LPV-123",
        student_id=None,
        source_artefact_plan_id=None,
        manifest_json={"artefact_id": "PK-TEST"},
        artefact_refs=None,
        created_at=None,
    )

    app.dependency_overrides[get_db] = _override_db(pack=pack)

    response = client.get("/artefacts/post-class-review-packs/PK-TEST")
    assert response.status_code == 200
    body = response.json()
    assert body["artefact_id"] == "PK-TEST"

    app.dependency_overrides.clear()
