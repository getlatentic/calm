"""The published study imported: read back as content, concluded, and as Part 1 read it."""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

import pytest
from docx import Document
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.concluded_record import is_concluded
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.artefacts.types.post_class_review_pack.application.request.lesson_note_input import (  # noqa: E501
    with_lesson_note,
)
from app.domains.assessments.infrastructure.study_classwork import SqlAlchemyStudyClasswork
from app.domains.assessments.models import StudyClassworkAnswer, StudyClassworkScript
from app.domains.content.domain.types import ContentType
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.evaluation.infrastructure.study_rating_models import (
    StudyComparativeJudgement,
    StudyCriterionScore,
    StudyRatingDocument,
)
from app.domains.evaluation.infrastructure.study_ratings import SqlAlchemyStudyRatings
from app.domains.experiments.infrastructure.models import (
    ExperimentConditionRun,
    ExperimentExecution,
    ExperimentFocalCase,
)
from app.domains.learners.models import LearnerProfile
from app.domains.school.models.core import GradeLevel, Subject
from app.domains.school.models.structure import Course
from app.domains.teaching.models import LessonPeriod, SchemeOfWork
from app.shared.concluded import ConcludedLessonError
from experiments.h1_condition_eval.dataset import EVAL_SET_PATH
from experiments.h1_condition_eval.note_editorial import CLEAN_DIR
from experiments.study_import.dataset import (
    LESSON_PLANS,
    RATINGS,
    DatasetMismatchError,
    ReleasedStudy,
)
from experiments.study_import.documents import ReturnedDocument
from experiments.study_import.importer import AlreadyImportedError, import_study
from experiments.study_import.ratings import ObjectiveNames
from tests.part_1_input import CONDITIONS, RELEASE, part_1_inputs, part_1_request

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


@pytest.fixture
def release(tmp_path: Path) -> ReleasedStudy:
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
    return ReleasedStudy(tmp_path)


async def _curriculum(db: AsyncSession) -> None:
    grade, subject = (
        GradeLevel(name="JSS1", sequence=1),
        Subject(name="Mathematics", code="MATH", category="Science"),
    )
    db.add_all([grade, subject])
    await db.flush()
    db.add(Course(name="JSS1 Mathematics", subject_id=subject.id, grade_level_id=grade.id))
    await db.flush()


async def _count(db: AsyncSession, model: type, *where: object) -> int:
    return int(await db.scalar(select(func.count()).select_from(model).where(*where)) or 0)


@pytest.mark.asyncio
async def test_the_study_is_imported_whole_and_once(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)

    report = await import_study(db, release)

    assert (report.lessons, report.lesson_notes, report.learners) == (6, 6, 9)
    assert (report.part_1_notes, report.part_2_notes) == (72, 52)
    assert (report.part_1_scores, report.part_2_judgements) == (2, 1)
    assert await _count(db, ExperimentExecution, ExperimentExecution.hypothesis == "H1") == 18
    assert await _count(db, ExperimentFocalCase) == 26
    assert await _count(db, ExperimentConditionRun) == 72 + 52
    with pytest.raises(AlreadyImportedError):
        await import_study(db, release)


@pytest.mark.asyncio
async def test_a_replaced_study_is_the_study_again_and_nothing_twice(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)

    report = await import_study(db, release, replace=True)

    assert (report.part_1_notes, report.part_2_notes, report.part_1_scores) == (72, 52, 2)
    assert await _count(db, ExperimentConditionRun) == 72 + 52
    assert await _count(db, LessonPeriod) == 6
    assert await _count(db, SchemeOfWork) == 6
    assert await _count(db, LearnerProfile) == 9
    assert await _count(db, StudyClassworkScript) == 1
    assert await is_concluded(db, "LPV-STUDY-t3-w05")


@pytest.mark.asyncio
async def test_only_the_base_the_researcher_approved_and_its_p0s_are_approved(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)
    rows = (
        await db.execute(
            select(
                Artefact.artefact_id,
                Artefact.review_status,
                Artefact.reviewed_by,
                Artefact.artefact_refs,
            ).where(Artefact.experiment_condition_run_id.is_not(None))
        )
    ).all()
    approved = {artefact_id for artefact_id, status, _, _ in rows if status == "approved"}

    assert {reviewer for _, status, reviewer, _ in rows if status == "approved"} == {
        "The study researcher"
    }
    assert {a for a in approved if "-student-" not in a} == {
        f"AT-STUDY-{lesson}-C3-d1"
        for lesson in ("t2-w09", "t3-w02", "t3-w04", "t3-w05", "t3-w06", "t3-w09")
    }
    assert {a for a in approved if "-student-" in a} == {a for a, *_ in rows if a.endswith("-P0")}
    p0 = next(refs for a, _, _, refs in rows if a == "AT-STUDY-t2-w09-student-06-P0")
    assert p0["base_note"] == "AT-STUDY-t2-w09-C3-d1"


@pytest.mark.asyncio
async def test_only_the_objectives_p1_personalised_carry_a_band(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)
    manifests = dict(
        (
            await db.execute(
                select(Artefact.artefact_id, Artefact.manifest).where(
                    Artefact.artefact_id.like("AT-STUDY-t2-w09-student-06-P%")
                )
            )
        ).all()
    )

    def bands(note: str) -> dict[str, str | None]:
        steps = manifests[f"AT-STUDY-t2-w09-student-06-{note}"]["steps"]
        return {step["lesson_objective_id"]: step.get("personalisation_band") for step in steps}

    assert set(bands("P0").values()) == {None}
    assert bands("P1") == {"lo-t2w09-01": "remediate", "lo-t2w09-02": None, "lo-t2w09-03": None}


@pytest.mark.asyncio
async def test_an_imported_lesson_is_the_teachers_content_concluded_and_read_only(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)

    content = await SqlAlchemyContentRecords().find(
        db, plan_version_id="LPV-STUDY-t3-w05", type=None, level=None, student_id=None
    )

    assert {(r.type, r.provenance.get("origin"), r.read_only) for r in content} == {
        (ContentType.LESSON_PLAN, "study_record", True),
        (ContentType.LESSON_NOTE, "study_record", True),
    }
    assert await is_concluded(db, "LPV-STUDY-t3-w05")
    note = (
        await db.execute(select(Artefact).where(Artefact.artefact_id == "AT-STUDY-t3-w05-note"))
    ).scalar_one()
    note.manifest = {"sections": []}
    with pytest.raises(ConcludedLessonError):
        await db.flush()


@pytest.mark.asyncio
async def test_the_study_runs_keep_the_pipeline_each_note_was_written_by(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)

    rows = (
        await db.execute(
            select(Artefact.scope, Artefact.student_id, Artefact.artefact_refs).where(
                Artefact.experiment_condition_run_id.is_not(None)
            )
        )
    ).all()
    by = {(scope, refs["study"]["condition"], refs["pipeline"]) for scope, _, refs in rows}

    assert by == {
        *(("class_level", c, "2026-08-25") for c in ("C0", "C1", "C2", "C3")),
        ("learner_level", "P0", "2026-08-25"),
        ("learner_level", "P1", "2026-09-02"),
    }
    assert {student for scope, student, _ in rows if scope == "learner_level"} == {
        f"ST-STUDY-0{n}" for n in range(1, 10)
    }


@pytest.mark.asyncio
async def test_a_lesson_read_back_from_the_database_is_the_input_part_1_read(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)
    part_1 = part_1_inputs()

    for lesson in part_1:
        plan = await db.scalar(
            select(PlanVersion.session_plan).where(PlanVersion.version_id == f"LPV-STUDY-{lesson}")
        )
        note = await db.scalar(
            select(Artefact.manifest).where(Artefact.artefact_id == f"AT-STUDY-{lesson}-note")
        )
        rebuilt = with_lesson_note(plan, {s["step_id"]: s["body"] for s in note["sections"]})
        for condition in CONDITIONS:
            assert part_1_request(rebuilt, condition) == part_1_request(
                part_1[lesson], condition
            ), lesson


@pytest.mark.asyncio
async def test_each_rating_is_kept_in_the_studys_terms_against_the_note_it_rated(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)

    scores = (await db.execute(select(StudyCriterionScore))).scalars().all()
    [judgement] = (await db.execute(select(StudyComparativeJudgement))).scalars().all()

    assert {(s.artefact_id, s.criterion_id, s.score, s.comment) for s in scores} == {
        ("AT-STUDY-t3-w05-C2-d3", "curriculum_objective_alignment", 4, "Covers."),
        ("AT-STUDY-t3-w05-C2-d3", "instructional_quality", 5, None),
    }
    assert (judgement.artefact_a_id, judgement.artefact_b_id) == (
        "AT-STUDY-t2-w09-student-01-P0",
        "AT-STUDY-t2-w09-student-01-P1",
    )
    assert (judgement.criterion_id, judgement.choice, judgement.favoured_condition) == (
        "adaptive_calibration",
        "B clearly better",
        "P1",
    )
    judgement.comment = "edited"
    with pytest.raises(ConcludedLessonError):
        await db.flush()


@pytest.mark.skipif(
    not (RELEASE / LESSON_PLANS).is_dir(), reason="the published datasets are not here"
)
@pytest.mark.asyncio
async def test_the_published_study_imports_every_rating(db: AsyncSession) -> None:
    await _curriculum(db)

    report = await import_study(db, ReleasedStudy(RELEASE))

    assert (report.part_1_scores, report.part_2_judgements) == (1212, 199)


@pytest.mark.asyncio
async def test_a_notes_ratings_read_back_from_either_side_of_a_comparison(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)
    reader = SqlAlchemyStudyRatings()

    part_1 = await reader.for_note(db, "AT-STUDY-t3-w05-C2-d3")
    p0 = await reader.for_note(db, "AT-STUDY-t2-w09-student-01-P0")
    p1 = await reader.for_note(db, "AT-STUDY-t2-w09-student-01-P1")

    assert [score.score for score in part_1.scores] == [4, 5]
    assert part_1.scores[0].objective_text == "identify properties of cylinders and spheres"
    assert [(d.shown_as, d.closing_comment) for d in part_1.documents] == [
        (None, "Clear throughout.")
    ]
    assert p1.judgements[0].objective_text == "carry out order of operation in algebra"
    assert [d.shown_as for d in p1.documents] == ["B"]
    assert (p0.judgements[0].shown_as, p0.judgements[0].other_note_id) == (
        "A",
        "AT-STUDY-t2-w09-student-01-P1",
    )
    assert (p1.judgements[0].shown_as, p1.judgements[0].favoured_condition) == ("B", "P1")
    tallies = await reader.tally(db, ["LPV-STUDY-t3-w05", "LPV-STUDY-t2-w09", "LPV-STUDY-t3-w02"])
    assert [(t.plan_version_id, t.scores, t.judgements, t.raters) for t in tallies] == [
        ("LPV-STUDY-t3-w05", 2, 0, 1),
        ("LPV-STUDY-t2-w09", 0, 1, 1),
    ]


@pytest.mark.asyncio
async def test_a_learners_classwork_is_kept_as_marked_and_read_back(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    report = await import_study(db, release)

    classwork = await SqlAlchemyStudyClasswork().for_learner(db, "LPV-STUDY-t2-w09", "ST-STUDY-06")
    absent = await SqlAlchemyStudyClasswork().for_learner(db, "LPV-STUDY-t2-w09", "ST-STUDY-04")

    assert report.classwork_scripts == 1
    assert [(q.n, q.lesson_objective_id, q.answer) for q in classwork.questions] == [
        (1, "lo-t2w09-01", "$34n$")
    ]
    assert classwork.script is not None
    [answer] = classwork.script.answers
    assert (classwork.script.teacher_total, answer.mark, answer.misconception_code) == (
        "0/1",
        "incorrect",
        "adds_before_multiplying",
    )
    assert absent.script is None
    row = (await db.execute(select(StudyClassworkAnswer))).scalar_one()
    row.mark = "correct"
    with pytest.raises(ConcludedLessonError):
        await db.flush()


@pytest.mark.asyncio
async def test_each_returned_document_keeps_its_date_and_closing_comment(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    report = await import_study(db, release)
    documents = (await db.execute(select(StudyRatingDocument))).scalars().all()
    [judgement] = (await db.execute(select(StudyComparativeJudgement))).scalars().all()

    assert (report.rating_documents, report.closing_comments) == (2, 1)
    assert {(d.packet, d.date_completed, d.closing_comment) for d in documents} == {
        ("h1-pkt-010", "September 2nd, 2026.", "Clear throughout."),
        ("h2-pkt-004", "September 2nd, 2026.", None),
    }
    assert judgement.lesson_objective_id == "lo-t2w09-01"


def test_a_page_names_its_objective_however_the_maths_was_typeset() -> None:
    names = ObjectiveNames(
        {
            "t3-w06": {
                "lesson_plan_objectives": [
                    {"lesson_objective_id": "lo-a", "objective_text": "construct parallel lines"},
                    {
                        "lesson_objective_id": "lo-90",
                        "objective_text": "construct angle $90^\\circ$",
                    },
                    {
                        "lesson_objective_id": "lo-60",
                        "objective_text": "construct angle $60^\\circ$",
                    },
                ]
            }
        }
    )
    document = ReturnedDocument(None, None, {1: "construct angle 60∘", 2: "construct angle 90∘"})
    row = {"lesson": "t3-w06", "document": "d.docx", "objective_index": "2"}

    assert names.on_page(row, {"d.docx": document}) == "lo-90"
    with pytest.raises(DatasetMismatchError, match="not an objective of t3-w06"):
        names.on_page({**row, "objective_index": "3"}, {"d.docx": document})
