from types import SimpleNamespace

import pytest

from app.domains.compiler.services.compiler_service import CompilerService


@pytest.mark.asyncio
async def test_compile_plan_version_to_pack():
    plan_ir = {
        "subject": "Mathematics (General)",
        "track": "General",
        "grade": "SS1",
        "term": "First Term",
        "week": 1,
        "topic": "Revision and number bases",
        "subtopic": "Place value and number systems",
        "objectives": ["Convert numbers between common bases"],
        "steps": [
            {
                "step_id": "step-1",
                "type": "explain",
                "title": "Place value",
                "content": "Explain place value.",
                "estimated_minutes": 10,
            },
            {
                "step_id": "step-2",
                "type": "practice",
                "title": "Practice conversions",
                "content": "Convert 1010 (base 2) to base 10.",
                "estimated_minutes": 15,
            },
        ],
    }

    plan_version = SimpleNamespace(version_id="LPV-TEST", plan_ir_json=plan_ir)

    class FakeSession:
        def __init__(self):
            self.added = []

        def add(self, instance):
            self.added.append(instance)

        def commit(self):
            return None

        def refresh(self, instance):
            return instance

    db = FakeSession()
    service = CompilerService()
    pack = await service.compile_plan_version(db, plan_version, job_id="CJ-TEST")

    assert pack.pack_id.startswith("PK-")
    assert pack.manifest_json["plan_version_id"] == "LPV-TEST"
    assert len(pack.manifest_json["steps"]) == 2
    assert pack.manifest_json["steps"][0]["items"]

