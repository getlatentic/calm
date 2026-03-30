from types import SimpleNamespace

import pytest

from app.domains.compiler.services.compiler_service import CompilerService


@pytest.mark.asyncio
async def test_compile_plan_version_to_pack():
    session_plan = {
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
                "kc_type": "representation",
                "kc_focus": "convert numbers between common bases",
                "source_form": "base 2",
                "target_form": "base 10",
            }
        ],
        "steps": [
            {
                "step_id": "step-intro",
                "step_kind": "intro",
                "instructional_type": None,
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Intro",
                "content": "Set induction.",
                "estimated_minutes": 5,
            },
            {
                "step_id": "step-2",
                "step_kind": "core",
                "instructional_type": "explain_example_practice",
                "kc_type": "representation",
                "lesson_objective_id": "obj01",
                "title": "Practice conversions",
                "content": "Convert 1010 (base 2) to base 10.",
                "estimated_minutes": 15,
            },
            {
                "step_id": "step-evaluation",
                "step_kind": "evaluation",
                "instructional_type": "check",
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Evaluation",
                "content": "Solve a quick check.",
                "estimated_minutes": 5,
            },
        ],
    }

    plan_version = SimpleNamespace(version_id="LPV-TEST", session_plan=session_plan)

    class FakeSession:
        def __init__(self):
            self.added = []

        def add(self, instance):
            self.added.append(instance)

        async def commit(self):
            pass

        async def refresh(self, instance):
            pass

    db = FakeSession()
    class FakeItemWriter:
        async def write_items(self, *args, **kwargs):
            return [
                {
                    "id": "block-exp-01",
                    "type": "explanation",
                    "content": "Convert 1010 (base 2) to base 10.",
                }
            ]

    service = CompilerService(item_writer=FakeItemWriter())
    pack = await service.compile_plan_version(db, plan_version, job_id="CJ-TEST")

    assert pack.pack_id.startswith("PK-")
    assert pack.manifest_json["plan_version_id"] == "LPV-TEST"
    assert len(pack.manifest_json["steps"]) == 2
    assert pack.manifest_json["lesson_plan_objectives"][0]["lesson_objective_id"] == "obj01"
    assert pack.manifest_json["steps"][0]["blocks"]
