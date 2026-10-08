"""A plugin that implements the revision note writes the sections the class pack is made of."""

from __future__ import annotations

import uuid
from pathlib import Path

import pytest
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (
    review_pack_manifest_to_sections,
)
from app.domains.artefacts.types.post_class_review_pack.schemas import PostClassReviewPack
from app.domains.content.application.plugins import PluginInstaller
from app.domains.content.domain.types import BuiltIn, Level
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.plugin_store import SqlAlchemyPlugins
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content.plugins.reader import folder_digest, read_plugin
from app.domains.content_engine.infrastructure.engine import EngineRefusedError, Request
from app.domains.teaching.models.syllabus import LessonPeriod
from tests.content_engine_support import (
    PLAN,
    SESSION_PLAN,
    ScriptedWriter,
    engine_over,
    seed_lesson,
)

WRITER = Path(__file__).parents[3] / "plugins" / "revision-note-writer"
NOTE = BuiltIn.REVISION_NOTE.value


def _section(title: str = "Adding fractions") -> dict[str, object]:
    return {
        "title": title,
        "explanation": "Fractions with the same denominator add by adding the numerators.",
        "figures": [
            {
                "caption": "A bar split in four",
                "drawing": "\\begin{tikzpicture}\\draw (0,0) rectangle (4,1);\\end{tikzpicture}",
            }
        ],
        "worked_examples": [
            {
                "problem": "Find $\\frac{1}{4}+\\frac{2}{4}$.",
                "solution": [
                    {"working": "$\\frac{1+2}{4}$", "commentary": "Add the numerators."},
                    {"working": "$\\frac{3}{4}$", "commentary": "Keep the denominator."},
                ],
                "answer": "$\\frac{3}{4}$",
            }
        ],
        "practice": [{"question": "Find $\\frac{1}{8}+\\frac{2}{8}$.", "answer": "$\\frac{3}{8}$"}],
    }


async def _installed(db: AsyncSession) -> None:
    await seed_lesson(db)
    await db.execute(
        update(PlanVersion)
        .where(PlanVersion.version_id == PLAN)
        .values(session_plan={**SESSION_PLAN, "references": ["Mathematics Made Easy, page 12"]})
    )
    period = uuid.uuid4()
    db.add_all(
        [
            LessonPeriod(
                id=period, scheme_of_work_id=uuid.uuid4(), period_number=1, subtopic_id="sub-1"
            ),
            LessonPlan(
                plan_id="P-ENGINE-1",
                lesson_period_id=period,
                title="Adding fractions",
                subject="Mathematics",
                track="General",
                grade="JSS1",
            ),
        ]
    )
    await db.flush()
    plugin, problems = read_plugin(WRITER)
    assert plugin is not None, problems
    catalogue = build_content_catalogue()
    await PluginInstaller(catalogue, SqlAlchemyPlugins()).install(
        db, plugin, folder_digest(WRITER), "Researcher"
    )
    await catalogue.make_default(db, NOTE, Level.CLASS, "revision-note-writer", "Researcher")


@pytest.mark.asyncio
async def test_the_sections_are_stored_as_the_class_pack_the_pipeline_would_store(
    db: AsyncSession,
) -> None:
    await _installed(db)
    writer = ScriptedWriter({"lop01": [_section()]})

    built = await engine_over(db, writer).build(Request(type=NOTE, plan_version_id=PLAN))

    record = await SqlAlchemyContentRecords().get(db, built.saved_as)
    assert record is not None
    assert (record.type, record.kind, record.level) == (NOTE, "post_class_review_pack", Level.CLASS)
    assert record.review_status == "pending"
    assert record.provenance["generator"] == {
        "harness": "engine",
        "schema": "spec",
        "ref": "revision-note-writer",
        "spec_revision": 2,
    }
    sections = review_pack_manifest_to_sections(PostClassReviewPack.model_validate(record.manifest))
    # The pack is stored by lesson step, as the pipeline stores it: each step of the
    # objective carries the objective's section.
    assert {section.title for section in sections} == {"Adding fractions"}
    section = sections[0]
    assert "tikzpicture" in section.blocks[0].text
    assert section.blocks[0].source_refs
    assert section.practice[0].answer == "$\\frac{3}{8}$"


@pytest.mark.asyncio
async def test_a_lesson_with_a_class_pack_takes_no_second_one(db: AsyncSession) -> None:
    await _installed(db)
    await engine_over(db, ScriptedWriter({"lop01": [_section()]})).build(
        Request(type=NOTE, plan_version_id=PLAN)
    )

    with pytest.raises(EngineRefusedError, match="already has a class revision note"):
        await engine_over(db, ScriptedWriter({"lop01": [_section("Again")]})).build(
            Request(type=NOTE, plan_version_id=PLAN)
        )
