"""Writing a lesson plan from a teacher's document, through the real MCP tools and checks.

The lesson is held in memory and saving is recorded; the checks a plan must pass, the tools,
the drafts table and the writer's tool handling are the real ones.
"""

from __future__ import annotations

import copy
import io
import json

import pytest
from dspy.utils import DummyLM
from mcp import Client

from app.domains.artefacts.types.lesson_plan.application.manual_check import check_manual_plan
from app.domains.artefacts.types.lesson_plan.drafting.validation.validator_service import (
    SessionPlanValidatorService,
)
from app.domains.content_engine.domain.draft import DraftError
from app.domains.content_engine.domain.plan_draft import set_at
from app.domains.content_engine.infrastructure.documents import (
    DocumentUnreadableError,
    document_text,
)
from app.domains.content_engine.infrastructure.engine import EngineIncompleteError
from app.domains.content_engine.infrastructure.plan_engine import PlanImportEngine
from app.domains.content_engine.infrastructure.plan_writer import PlanWriter
from app.shared.json_types import JsonObject
from tests.plan_import_support import CONTEXT, DOCUMENT, LESSON, PLAN, InMemoryPlanning, plan_server


def test_a_pointer_replaces_a_field_and_appends_to_a_list() -> None:
    plan = {"steps": [{"title": "A"}]}

    edited = set_at(plan, "/steps/0/title", "B")
    appended = set_at(edited, "/steps/-", {"title": "C"})

    assert plan == {"steps": [{"title": "A"}]}
    assert appended == {"steps": [{"title": "B"}, {"title": "C"}]}
    with pytest.raises(DraftError, match="does not name a place"):
        set_at(plan, "/steps/5/title", "x")
    with pytest.raises(DraftError, match="JSON pointer"):
        set_at(plan, "steps", "x")


def test_the_check_passes_a_complete_plan_and_reports_the_model_s_own_refusals() -> None:
    validator = SessionPlanValidatorService()
    without_ids = copy.deepcopy(PLAN)
    for step in without_ids["steps"]:
        for block in step["blocks"]:
            block.pop("id")

    assert check_manual_plan(CONTEXT, PLAN, validator).passes
    issues = check_manual_plan(CONTEXT, without_ids, validator).issues
    assert list(issues) == ["plan"]
    assert "steps.1.blocks.0.explanation.id: Field required" in issues["plan"]


class _ScriptedPlanWriter:
    """Writes as a model would: a first attempt the checks refuse, then an edit that fixes it."""

    def __init__(self, attempt: JsonObject, fixes: list[tuple[str, object]]) -> None:
        self.attempt = attempt
        self.fixes = fixes
        self.seen: dict[str, object] = {}

    async def write(self, client: Client, draft: JsonObject) -> str:
        self.seen["draft"] = draft
        written = await client.call_tool(
            "write_plan_draft", {"draft_id": draft["draft_id"], "plan": self.attempt}
        )
        self.seen["after_write"] = json.loads(written.content[0].text)  # type: ignore[union-attr]
        for path, value in self.fixes:
            await client.call_tool(
                "edit_plan_draft", {"draft_id": draft["draft_id"], "path": path, "value": value}
            )
        return "Wrote the plan from the document."


def _missing_the_evaluation_type() -> JsonObject:
    attempt = copy.deepcopy(PLAN)
    attempt["steps"][2].pop("instructional_type")
    return attempt


@pytest.mark.asyncio
async def test_a_plan_is_written_fixed_and_saved_through_the_tools(db) -> None:  # type: ignore[no-untyped-def]
    planning = InMemoryPlanning()
    writer = _ScriptedPlanWriter(
        _missing_the_evaluation_type(), [("/steps/2/instructional_type", "check")]
    )

    imported = await PlanImportEngine(
        lambda: plan_server(db, planning), lambda: writer
    ).import_plan(session_id=LESSON, document=DOCUMENT, for_teacher="teacher-7")

    brief = writer.seen["draft"]
    assert brief["source"] == DOCUMENT  # type: ignore[index]
    assert brief["curriculum_objectives"][0]["curriculum_objective_id"] == "cur_obj01"  # type: ignore[index]
    assert "curriculum_objectives" not in brief["plan_schema"]["properties"]  # type: ignore[index]
    assert writer.seen["after_write"]["issues"] == {  # type: ignore[index]
        "errors": [
            {
                "path": ["steps", "eval"],
                "message": "evaluation steps must use instructional_type='check'",
            }
        ]
    }
    assert imported.plan_version_id == "LPV-IMPORTED-1"
    assert planning.saved == [(LESSON, PLAN, "teacher-7")]


@pytest.mark.asyncio
async def test_a_plan_with_issues_left_is_never_saved(db) -> None:  # type: ignore[no-untyped-def]
    planning = InMemoryPlanning()
    writer = _ScriptedPlanWriter(_missing_the_evaluation_type(), [])

    with pytest.raises(EngineIncompleteError, match="instructional_type"):
        await PlanImportEngine(lambda: plan_server(db, planning), lambda: writer).import_plan(
            session_id=LESSON, document=DOCUMENT, for_teacher=None
        )

    assert planning.saved == []


@pytest.mark.asyncio
async def test_the_real_plan_writer_uses_the_plan_tools(db) -> None:  # type: ignore[no-untyped-def]
    """The writer's own tool handling, with only the model's replies scripted."""
    planning = InMemoryPlanning()

    class _Scripted:
        async def write(self, client, draft):  # type: ignore[no-untyped-def]
            draft_id = draft["draft_id"]
            replies = [
                {
                    "next_thought": "Write the plan.",
                    "tool_calls": {
                        "tool_calls": [
                            {
                                "name": "write_plan_draft",
                                "args": {
                                    "draft_id": draft_id,
                                    "plan": _missing_the_evaluation_type(),
                                },
                            }
                        ]
                    },
                },
                {
                    "next_thought": "Fix the evaluation step.",
                    "tool_calls": {
                        "tool_calls": [
                            {
                                "name": "edit_plan_draft",
                                "args": {
                                    "draft_id": draft_id,
                                    "path": "/steps/2/instructional_type",
                                    "value": "check",
                                },
                            }
                        ]
                    },
                },
                {
                    "next_thought": "Done.",
                    "tool_calls": {
                        "tool_calls": [{"name": "submit", "args": {"summary": "Plan written."}}]
                    },
                },
            ]
            return await PlanWriter(DummyLM(replies)).write(client, draft)

    imported = await PlanImportEngine(
        lambda: plan_server(db, planning), lambda: _Scripted()
    ).import_plan(session_id=LESSON, document=DOCUMENT, for_teacher=None)

    assert imported.summary == "Plan written."
    assert planning.saved[0][1] == PLAN


@pytest.mark.asyncio
async def test_an_outside_client_without_an_access_code_cannot_start_a_plan(db) -> None:  # type: ignore[no-untyped-def]
    async with Client(plan_server(db, InMemoryPlanning())) as client:
        started = await client.call_tool(
            "start_plan_import", {"session_id": LESSON, "document": DOCUMENT}
        )

    assert started.is_error
    assert "Sign in" in started.content[0].text  # type: ignore[union-attr]


def test_a_document_s_text_is_read_from_text_word_and_pdf() -> None:
    from docx import Document

    word = Document()
    word.add_paragraph("Objective: add fractions.")
    table = word.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text, table.rows[0].cells[1].text = "Starter", "5 min"
    buffer = io.BytesIO()
    word.save(buffer)

    assert document_text("plan.md", b"# Plan\nAdd fractions.") == "# Plan\nAdd fractions."
    assert (
        document_text("plan.docx", buffer.getvalue())
        == "Objective: add fractions.\nStarter | 5 min"
    )
    assert "Add fractions" in document_text("plan.pdf", _one_line_pdf("Add fractions"))
    with pytest.raises(DocumentUnreadableError, match="send one of"):
        document_text("plan.pages", b"...")
    with pytest.raises(DocumentUnreadableError, match="could not be read"):
        document_text("plan.docx", b"not a zip")


def _one_line_pdf(text: str) -> bytes:
    """A one-page PDF that shows ``text``, written by hand so the test needs no PDF writer."""
    stream = f"BT /F1 12 Tf 72 720 Td ({text}) Tj ET".encode()
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = io.BytesIO(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(out.tell())
        out.write(b"%d 0 obj\n" % number + body + b"\nendobj\n")
    xref = out.tell()
    out.write(b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1))
    for offset in offsets:
        out.write(b"%010d 00000 n \n" % offset)
    out.write(
        b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, xref)
    )
    return out.getvalue()


def test_the_writer_s_schema_names_every_field_as_the_rules_do() -> None:
    from app.domains.content_engine.application.plan_importing import content_schema

    definitions = content_schema()["$defs"]
    objective = definitions["LessonPlanObjective"]["properties"]
    step = definitions["PlanStep"]["properties"]

    assert set(PLAN["lesson_plan_objectives"][0]) <= set(objective)
    assert all(set(fixture) <= set(step) for fixture in PLAN["steps"] if "blocks" in fixture)
    assert not {"knowledge_type", "knowledge_focus", "step_role"} & (set(objective) | set(step))
