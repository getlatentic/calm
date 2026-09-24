"""The published study's two datasets in miniature, and the curriculum an import needs."""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

from docx import Document
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.models.core import GradeLevel, Subject
from app.domains.school.models.structure import Course
from experiments.h1_condition_eval.dataset import EVAL_SET_PATH
from experiments.h1_condition_eval.note_editorial import CLEAN_DIR
from experiments.study_import.dataset import LESSON_PLANS, RATINGS

PART_1 = Path("experiments/h1_condition_eval/runs/c0c3-prism-objective/run.json")
PART_2 = Path("experiments/h2_personalisation_eval/runs/h2-deepseek-clean/run.json")
#: Rows in the published datasets' shape; the repository holds no rating documents.
PART_1_RATINGS = (
    "rater,delivery_order,external_packet_id,internal_packet_id,lesson,condition,draw,"
    "objective_index,lesson_objective_id,criterion,score,comment,document\n"
    "rater-2,4,h1-pkt-010,x,t3-w05,C2,3,1,lo-t3w05-01,1,4,Covers.,ratings/delivered/R2-P1-04.docx\n"
    "rater-2,4,h1-pkt-010,x,t3-w05,C2,3,1,lo-t3w05-01,3,5,,ratings/delivered/R2-P1-04.docx\n"
)
PART_2_JUDGEMENTS = (
    "rater,delivery_order,external_packet_id,internal_packet_id,lesson,student,ability_stratum,"
    "objective_index,criterion,chose,favoured_arm,a_was,b_was,comment,document\n"
    "rater-1,1,h2-pkt-004,x,t2-w09,student-01,lower,1,2,B clearly better,P1,P0,P1,"
    "Breaks the steps down.,ratings/delivered/R1-P2-01.docx\n"
)

#: A lesson's marked classwork in the release's form; the real scripts never enter the repository.
CLASSWORK = """<?xml version="1.0" encoding="utf-8"?>
<classwork lesson="t2-w09" assessed-set="step-t2w09-02:b4" set-source="step_practice_block">
  <question n="1" objective="lo-t2w09-01">
    <text>$4n + 3n \\times 10$</text>
    <answer source="teacher_correction">$34n$</answer>
  </question>
  <student id="student-06" teacher-total="0/1" capture-complete="true">
    <response n="1" mark="incorrect" uncertain="false">
      <working>$7n \\times 10 = 70n$</working>
      <misconception code="adds_before_multiplying" source="researcher">added first</misconception>
    </response>
  </student>
</classwork>
"""


def _returned_document(path: Path, page: str, objective: str, closing: str | None) -> None:
    """A returned rating document in the shape the study's documents have."""
    document = Document()
    document.add_paragraph("Date completed: September 2nd, 2026.____________________")
    document.add_paragraph(page)
    document.add_paragraph(f"Learning objective. {objective}")
    table = document.add_table(rows=2, cols=1)
    table.rows[0].cells[0].text = "Your comments on this set (optional)"
    table.rows[1].cells[0].text = closing or ""
    path.parent.mkdir(parents=True, exist_ok=True)
    document.save(str(path))


def _provenance(root: Path) -> None:
    files = [
        {"path": str(p.relative_to(root)), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        for p in sorted(root.rglob("*"))
        if p.is_file()
    ]
    (root / "PROVENANCE.json").write_text(json.dumps({"files": files}))


def write_release(tmp_path: Path) -> Path:
    """The study's files as the two datasets publish them, from the repository's copies."""
    shutil.copytree(CLEAN_DIR, tmp_path / LESSON_PLANS / "notes")
    classwork = tmp_path / LESSON_PLANS / "transcripts" / "t2-w09" / "classwork.xml"
    classwork.parent.mkdir(parents=True)
    classwork.write_text(CLASSWORK, encoding="utf-8")
    ratings = tmp_path / RATINGS
    for source, target in (
        (EVAL_SET_PATH, "inputs/eval_set.json"),
        (PART_1, "runs/h1/c0c3-prism-objective/run.json"),
        (PART_2, "runs/h2/h2-deepseek-clean/run.json"),
    ):
        (ratings / target).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(source, ratings / target)
    (ratings / "ratings").mkdir()
    (ratings / "ratings" / "part1_ratings.csv").write_text(PART_1_RATINGS)
    (ratings / "ratings" / "part2_judgements.csv").write_text(PART_2_JUDGEMENTS)
    _returned_document(
        ratings / "ratings/delivered/R2-P1-04.docx",
        "Objective 1 of 2 — your scores",
        "identify properties of cylinders and spheres",
        "Clear throughout.",
    )
    _returned_document(
        ratings / "ratings/delivered/R1-P2-01.docx",
        "Objective 1 of 1 — your comparison",
        "carry out order of operation in algebra",
        None,
    )
    _provenance(tmp_path / LESSON_PLANS)
    _provenance(ratings)
    return tmp_path


async def seed_curriculum(db: AsyncSession) -> None:
    grade, subject = (
        GradeLevel(name="JSS1", sequence=1),
        Subject(name="Mathematics", code="MATH", category="Science"),
    )
    db.add_all([grade, subject])
    await db.flush()
    db.add(Course(name="JSS1 Mathematics", subject_id=subject.id, grade_level_id=grade.id))
    await db.flush()
