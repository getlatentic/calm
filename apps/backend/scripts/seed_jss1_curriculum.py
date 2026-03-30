"""Seed JSS1 Mathematics curriculum and syllabus data from processed JSON.

Loads themes, topics, subtopics (with full NERDC design fields),
scheme-of-work weeks, lesson periods, reference material metadata,
knowledge components, and sample students.

Usage:
    cd apps/backend
    uv run python scripts/seed_jss1_curriculum.py
"""
from __future__ import annotations

import asyncio
import json
import logging
import uuid
from datetime import date
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

logging.basicConfig(
    level=logging.INFO, format="%(levelname)s  %(message)s"
)
logger = logging.getLogger(__name__)

DATASET = (
    Path(__file__).resolve().parents[3] / "dataset" / "processed"
)
GRADE = "JSS1"
SUBJECT = "Mathematics"
SUBJECT_CODE = "MATH"
TRACK = "General"
YEAR = "2024/2025"
TEXTBOOK_SOURCE_ID = "siyavula-jss1-math"


def load_json(path: Path) -> list | dict:
    return json.loads(path.read_text(encoding="utf-8"))


async def seed_jss1(db: AsyncSession):
    """Seed JSS1 Mathematics curriculum and supporting data."""
    from app.domains.curriculum.models.curriculum import (
        ClassSession,
        CurriculumSubtopic,
        CurriculumTopic,
        ReferenceMaterial,
    )
    from app.domains.curriculum.models.syllabus import (
        LessonPeriod,
        SchemeOfWork,
        TermClassSubject,
    )
    from app.domains.curriculum.models.themes import CurriculumTheme
    from app.domains.school.models.core import (
        AcademicYear,
        GradeLevel,
        Subject,
    )
    from app.domains.school.models.structure import (
        Class,
        Course,
    )
    from app.domains.school.models.teacher import (
        Teacher,
        TeacherWorkspace,
    )
    from app.domains.students.models.student import (
        StudentProfile,
    )

    # ── Load JSON data ──
    themes_data = load_json(
        DATASET / "curriculum" / "jss1_themes.json"
    )
    topics_data = load_json(
        DATASET / "curriculum" / "jss1_topics_enriched.json"
    )
    scheme_data = load_json(
        DATASET / "scheme-of-work" / "jss1_scheme.json"
    )
    # ── 1. Academic year ──
    result = await db.execute(
        select(AcademicYear).where(AcademicYear.name == YEAR)
    )
    ay = result.scalars().first()
    if not ay:
        ay = AcademicYear(
            name=YEAR,
            start_date=date(2024, 9, 1),
            end_date=date(2025, 7, 31),
            is_current=True,
        )
        db.add(ay)
        await db.flush()
    logger.info("Academic year: %s", ay.name)

    # ── 2. Grade level ──
    result = await db.execute(
        select(GradeLevel).where(GradeLevel.name == GRADE)
    )
    grade = result.scalars().first()
    if not grade:
        grade = GradeLevel(name=GRADE, sequence=1)
        db.add(grade)
        await db.flush()

    # ── 3. Subject ──
    result = await db.execute(
        select(Subject).where(Subject.code == SUBJECT_CODE)
    )
    subj = result.scalars().first()
    if not subj:
        subj = Subject(
            name=SUBJECT,
            code=SUBJECT_CODE,
            category="Science",
            is_compulsory=True,
            is_trade=False,
        )
        db.add(subj)
        await db.flush()

    # ── 4. Course ──
    result = await db.execute(
        select(Course).where(
            Course.subject_id == subj.id,
            Course.grade_level_id == grade.id,
        )
    )
    course = result.scalars().first()
    if not course:
        course = Course(
            name=f"{GRADE} {SUBJECT}",
            subject_id=subj.id,
            grade_level_id=grade.id,
        )
        db.add(course)
        await db.flush()

    # ── 5. Class ──
    result = await db.execute(
        select(Class).where(
            Class.name == GRADE,
            Class.grade_level_id == grade.id,
        )
    )
    klass = result.scalars().first()
    if not klass:
        klass = Class(name=GRADE, grade_level_id=grade.id)
        db.add(klass)
        await db.flush()

    # ── 6. Terms ──
    from app.domains.school.models.core import Term

    term_names = ["First Term", "Second Term", "Third Term"]
    term_dates = [
        (date(2024, 9, 16), date(2024, 12, 13)),
        (date(2025, 1, 6), date(2025, 3, 28)),
        (date(2025, 4, 28), date(2025, 7, 18)),
    ]
    for tname, (tstart, tend) in zip(term_names, term_dates):
        result = await db.execute(
            select(Term).where(
                Term.name == tname,
                Term.academic_year_id == ay.id,
            )
        )
        if not result.scalars().first():
            db.add(
                Term(
                    name=tname,
                    academic_year_id=ay.id,
                    start_date=tstart,
                    end_date=tend,
                    is_current=(tname == "First Term"),
                )
            )
    await db.flush()

    # ── 7. Themes ──
    theme_map: dict[str, uuid.UUID] = {}
    for t in themes_data:
        result = await db.execute(
            select(CurriculumTheme).where(
                CurriculumTheme.theme_key == t["key"]
            )
        )
        existing = result.scalars().first()
        if not existing:
            ct = CurriculumTheme(
                theme_key=t["key"], title=t["title"]
            )
            db.add(ct)
            await db.flush()
            theme_map[t["key"]] = ct.id
        else:
            theme_map[t["key"]] = existing.id
    logger.info("Themes: %d", len(theme_map))

    # ── 8. Topics + subtopics ──
    subtopic_count = 0
    for entry in topics_data:
        topic_key = entry["topic_key"]
        result = await db.execute(
            select(CurriculumTopic).where(
                CurriculumTopic.topic_key == topic_key
            )
        )
        if not result.scalars().first():
            # Derive general objectives from subtopic performance_objectives
            gen_objs: list[str] = []
            for st in entry.get("subtopics", []):
                for po in st.get("performance_objectives", []):
                    if po not in gen_objs:
                        gen_objs.append(po)
            ct = CurriculumTopic(
                topic_key=topic_key,
                subject=SUBJECT,
                track=TRACK,
                grade=GRADE,
                term="",
                week=0,
                topic=entry["topic"],
                general_objectives=gen_objs,
                theme_id=theme_map.get(entry["theme_key"]),
            )
            db.add(ct)
            await db.flush()

        for st in entry["subtopics"]:
            result = await db.execute(
                select(CurriculumSubtopic).where(
                    CurriculumSubtopic.subtopic_id
                    == st["subtopic_id"]
                )
            )
            if not result.scalars().first():
                cs = CurriculumSubtopic(
                    subtopic_id=st["subtopic_id"],
                    topic_key=topic_key,
                    title=st["title"],
                    performance_objectives=st.get(
                        "performance_objectives"
                    ),
                    teacher_activities=st.get(
                        "teacher_activities"
                    ),
                    student_activities=st.get(
                        "student_activities"
                    ),
                    teaching_learning_materials=st.get(
                        "teaching_learning_materials"
                    ),
                    evaluation_guide=st.get(
                        "evaluation_guide"
                    ),
                )
                db.add(cs)
                subtopic_count += 1
    await db.flush()
    logger.info(
        "Topics: %d, Subtopics: %d",
        len(topics_data),
        subtopic_count,
    )

    # ── 9. Class sessions (one per subtopic) ──
    session_count = 0
    for entry in topics_data:
        for seq, st in enumerate(entry["subtopics"], 1):
            sid = f"session-{st['subtopic_id']}"
            result = await db.execute(
                select(ClassSession).where(
                    ClassSession.session_id == sid
                )
            )
            if not result.scalars().first():
                db.add(
                    ClassSession(
                        session_id=sid,
                        topic_key=entry["topic_key"],
                        subtopic_id=st["subtopic_id"],
                        subject=SUBJECT,
                        track=TRACK,
                        grade=GRADE,
                        term="",
                        week=0,
                        day_index=seq,
                        sequence_in_topic=seq,
                        duration_minutes=40,
                        session_objectives=st.get(
                            "performance_objectives", []
                        ),
                    )
                )
                session_count += 1
    await db.flush()
    logger.info("Class sessions: %d", session_count)

    # ── 10. Scheme of Work per term ──
    # Build subtopic_id → topic_key and topic_key → name lookups
    subtopic_to_topic: dict[str, str] = {}
    topic_name_map: dict[str, str] = {}
    for t in topics_data:
        topic_name_map[t["topic_key"]] = t["topic"]
        for st in t.get("subtopics", []):
            subtopic_to_topic[st["subtopic_id"]] = t["topic_key"]

    # Pre-compute week titles: "Topic - N" when a topic
    # spans multiple weeks, plain topic name otherwise.
    topic_week_count: dict[str, int] = {}
    for weeks in scheme_data.values():
        for wk in weeks:
            breakdown = wk.get("breakdown", [])
            sids = [b["subtopic_id"] for b in breakdown]
            tkeys = list(dict.fromkeys(
                subtopic_to_topic[s] for s in sids
                if s in subtopic_to_topic
            ))
            wk["_topic_keys"] = tkeys
            label = " / ".join(
                topic_name_map.get(k, k) for k in tkeys
            )
            wk["_label"] = label
            topic_week_count.setdefault(label, 0)
            topic_week_count[label] += 1

    # Second pass: assign sequence numbers
    topic_seq: dict[str, int] = {}
    for weeks in scheme_data.values():
        for wk in weeks:
            label = wk["_label"]
            if topic_week_count[label] > 1:
                topic_seq.setdefault(label, 0)
                topic_seq[label] += 1
                wk["_title"] = (
                    f"{label} - {topic_seq[label]}"
                )
            else:
                wk["_title"] = label

    sow_count = 0
    period_count = 0
    for term_name, weeks in scheme_data.items():
        result = await db.execute(
            select(TermClassSubject).where(
                TermClassSubject.course_id == course.id,
                TermClassSubject.term == term_name,
            )
        )
        tcs = result.scalars().first()
        if not tcs:
            tcs = TermClassSubject(
                course_id=course.id,
                term=term_name,
                year=YEAR,
            )
            db.add(tcs)
            await db.flush()

        for wk in weeks:
            result = await db.execute(
                select(SchemeOfWork).where(
                    SchemeOfWork.term_class_subject_id
                    == tcs.id,
                    SchemeOfWork.week_number == wk["week"],
                )
            )
            sow = result.scalars().first()
            if not sow:
                breakdown = wk.get("breakdown", [])
                sow = SchemeOfWork(
                    term_class_subject_id=tcs.id,
                    week_number=wk["week"],
                    title=wk["_title"],
                    objectives={
                        "goals": [
                            b["title"] for b in breakdown
                        ],
                    },
                )
                db.add(sow)
                await db.flush()
                sow_count += 1

            # Create lesson periods — one per unique subtopic
            result = await db.execute(
                select(LessonPeriod).where(
                    LessonPeriod.scheme_of_work_id == sow.id
                )
            )
            if not result.scalars().all():
                breakdown = wk.get("breakdown", [])
                seen_sids: set[str] = set()
                period_num = 0
                for bd in breakdown:
                    sid = bd.get("subtopic_id")
                    if sid and sid in seen_sids:
                        continue
                    if sid:
                        seen_sids.add(sid)
                    period_num += 1
                    db.add(
                        LessonPeriod(
                            scheme_of_work_id=sow.id,
                            period_number=period_num,
                            title=bd.get("title"),
                            subtopic_id=sid,
                        )
                    )
                    period_count += 1
    await db.flush()
    logger.info(
        "Scheme weeks: %d, Lesson periods: %d",
        sow_count,
        period_count,
    )

    # ── 11. Reference material (Siyavula textbook) ──
    result = await db.execute(
        select(ReferenceMaterial).where(
            ReferenceMaterial.source_id == TEXTBOOK_SOURCE_ID
        )
    )
    ref_mat = result.scalars().first()
    if not ref_mat:
        # Collect all topic keys covered by the textbook
        all_topic_keys = [
            t["topic_key"] for t in topics_data
        ]
        ref_mat = ReferenceMaterial(
            source_id=TEXTBOOK_SOURCE_ID,
            type="textbook",
            title="Siyavula JSS1 Mathematics",
            subject=SUBJECT,
            track=TRACK,
            grade=GRADE,
            license="CC-BY",
            topics=all_topic_keys,
            chunk_refs=[],
        )
        db.add(ref_mat)
        await db.flush()

    logger.info(
        "Skipping textbook section and mapping seed. "
        "Record-level textbook seeding now runs through the dedicated textbook scripts."
    )

    # ── 14. Knowledge components ──
    from app.domains.curriculum.models.knowledge_components import (
        KnowledgeComponent,
    )

    kc_data = load_json(
        DATASET / "curriculum" / "jss1_knowledge_components.json"
    )
    kc_count = 0
    kc_skipped = 0
    for kc in kc_data:
        if kc["subtopic_id"] not in known_subtopics:
            kc_skipped += 1
            continue
        result = await db.execute(
            select(KnowledgeComponent).where(
                KnowledgeComponent.kc_code == kc["kc_code"]
            )
        )
        if not result.scalars().first():
            db.add(
                KnowledgeComponent(
                    kc_code=kc["kc_code"],
                    subtopic_id=kc["subtopic_id"],
                    description=kc["description"],
                    bloom_level=kc["bloom_level"],
                )
            )
            kc_count += 1
    await db.flush()
    logger.info(
        "Knowledge components: %d (skipped %d orphaned)",
        kc_count, kc_skipped,
    )

    # ── 15. Seed teacher + workspace ──
    teacher_auth = "code|uncle-tosin"
    result = await db.execute(
        select(Teacher).where(Teacher.auth_id == teacher_auth)
    )
    teacher = result.scalars().first()
    if not teacher:
        teacher = Teacher(
            auth_id=teacher_auth,
            email="uncle-tosin@school.com",
            full_name="Uncle Tosin",
        )
        db.add(teacher)
        await db.flush()

    # Find or create the First Term TCS for this course
    result = await db.execute(
        select(TermClassSubject).where(
            TermClassSubject.course_id == course.id,
            TermClassSubject.term == "First Term",
        )
    )
    first_term_tcs = result.scalars().first()
    if first_term_tcs:
        # Create workspace linked to TCS if not already present
        result = await db.execute(
            select(TeacherWorkspace).where(
                TeacherWorkspace.teacher_id == teacher.id,
                TeacherWorkspace.term_class_subject_id == first_term_tcs.id,
            )
        )
        if not result.scalars().first():
            db.add(
                TeacherWorkspace(
                    teacher_id=teacher.id,
                    term_class_subject_id=first_term_tcs.id,
                    is_primary=True,
                )
            )
            await db.flush()

    # ── 16. Sample JSS1 students ──
    student_names = [
        "Adebayo Oluwaseun",
        "Chidinma Okafor",
        "Fatimah Ibrahim",
        "Emeka Nwankwo",
        "Aisha Mohammed",
        "Chukwuemeka Obi",
        "Ngozi Eze",
        "Oluwadamilola Adeyemi",
        "Hauwa Abdullahi",
        "Ifeanyi Okoro",
    ]
    student_count = 0
    for name in student_names:
        result = await db.execute(
            select(StudentProfile).where(
                StudentProfile.full_name == name
            )
        )
        if not result.scalars().first():
            sid = (
                f"JSS1-{name.split()[0].lower()}"
                f"-{uuid.uuid4().hex[:4]}"
            )
            db.add(
                StudentProfile(
                    student_id=sid,
                    full_name=name,
                    grade=GRADE,
                    track=TRACK,
                    class_id=str(klass.id),
                    language_level="simple",
                    pace_preference="moderate",
                    time_budget_minutes=40,
                )
            )
            student_count += 1
    await db.flush()
    logger.info("Students: %d", student_count)

    await db.commit()
    logger.info("JSS1 Mathematics curriculum seeded.")


async def main():
    from app.db.session import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        await seed_jss1(db)


if __name__ == "__main__":
    asyncio.run(main())
