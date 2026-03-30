import logging
import random
import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.models.core import AcademicYear, GradeLevel, Subject
from app.domains.school.models.structure import Class, Course
from app.domains.school.models.teacher import Teacher, TeacherWorkspace
from app.domains.school.services.teacher_service import TeacherService
from app.domains.students.models.student import StudentProfile

logger = logging.getLogger(__name__)

TEACHER_SEEDS = [
    {"code": "uncle-tosin", "name": "Uncle Tosin", "subject": "Mathematics"},
    {"code": "aunty-blessing", "name": "Aunty Blessing", "subject": "English Language"},
    {"code": "dr-chika", "name": "Dr. Chika", "subject": "Physics"},
    {
        "code": "synthetic-teacher-1",
        "auth_id": "auth0|synthetic-teacher-1",
        "name": "Mr. Synthetic",
        "subject": "Mathematics",
    },
]

APP_SUBJECTS = [
    {"name": "Mathematics", "code": "MATH", "category": "Science", "is_compulsory": True},
    {"name": "English Language", "code": "ENG", "category": "Arts", "is_compulsory": True},
    {"name": "Physics", "code": "PHY", "category": "Science", "is_compulsory": False},
    {"name": "Chemistry", "code": "CHEM", "category": "Science", "is_compulsory": False},
    {"name": "Biology", "code": "BIO", "category": "Science", "is_compulsory": False},
]

GRADE_LEVELS = ["JSS1", "SS1", "SS2", "SS3"]


class SyntheticDataSeeder:
    """Seeds synthetic data for the teacher workspace demo."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.teacher_service = TeacherService()

    async def seed(self):
        """Run the seeder."""
        await self._seed_metadata()

        seeded_teachers = []
        for seed in TEACHER_SEEDS:
            if "auth_id" in seed:
                auth_id = seed["auth_id"]
            else:
                auth_id = f"code|{seed['code']}"

            email = f"{seed['code']}@school.com"

            teacher = await self.teacher_service.get_teacher_by_auth(self.db, auth_id)
            if not teacher:
                logger.info(f"Seeding teacher: {seed['name']} (Code: {seed['code']})")
                teacher = await self.teacher_service.create_teacher(
                    self.db,
                    auth_id=auth_id,
                    email=email,
                    full_name=seed["name"],
                )
                await self._seed_workspaces(teacher, seed["subject"])
            else:
                logger.info(f"Teacher {seed['name']} already exists. checking workspaces...")
                await self._seed_workspaces(teacher, seed["subject"])
            seeded_teachers.append(teacher)

        return seeded_teachers

    async def _seed_metadata(self):
        """Seed basic structure data."""
        result = await self.db.execute(select(AcademicYear))
        if not result.scalars().first():
            self.db.add(
                AcademicYear(
                    name="2024/2025",
                    start_date=date(2024, 9, 1),
                    end_date=date(2025, 7, 31),
                    is_current=True,
                )
            )

        # Find max existing sequence to avoid unique constraint conflicts
        from sqlalchemy import func
        max_seq_result = await self.db.execute(
            select(func.coalesce(func.max(GradeLevel.sequence), 0))
        )
        next_seq = max_seq_result.scalar() + 1

        for lvl in GRADE_LEVELS:
            result = await self.db.execute(
                select(GradeLevel).where(GradeLevel.name == lvl)
            )
            if not result.scalars().first():
                self.db.add(GradeLevel(name=lvl, sequence=next_seq))
                next_seq += 1

        for sub in APP_SUBJECTS:
            result = await self.db.execute(select(Subject).where(Subject.code == sub["code"]))
            if not result.scalars().first():
                self.db.add(Subject(**sub, is_trade=False))

        await self.db.commit()

    async def _seed_workspaces(self, teacher: Teacher, subject_name: str):
        """Create default workspaces for a teacher."""
        logger.info(f"Seeding workspaces for {teacher.full_name}...")

        result = await self.db.execute(select(Subject).where(Subject.name == subject_name))
        subject = result.scalars().first()
        if not subject:
            result = await self.db.execute(
                select(Subject).where(Subject.name.ilike(f"%{subject_name}%"))
            )
            subject = result.scalars().first()
        if not subject:
            logger.error(f"Subject {subject_name} not found for seeding!")
            return

        # One class per grade — research prototype, no multi-class
        grade_configs = [
            {"grade": "JSS1", "is_primary": False, "seed_weeks": False,
             "terms": ["First Term", "Second Term", "Third Term"]},
            {"grade": "SS1", "is_primary": True, "seed_weeks": True,
             "terms": ["First Term"]},
            {"grade": "SS2", "is_primary": False, "seed_weeks": True,
             "terms": ["First Term"]},
        ]

        for cfg in grade_configs:
            grade_name = cfg["grade"]
            result = await self.db.execute(
                select(GradeLevel).where(GradeLevel.name == grade_name)
            )
            grade = result.scalars().first()
            if not grade:
                continue

            course = await self._get_or_create_course(subject, grade)
            klass = await self._get_or_create_class(grade_name, grade)

            for term in cfg["terms"]:
                # Create TCS before workspace (TCS is the source of truth)
                tcs = await self._seed_schemes(
                    course, term=term, seed_weeks=cfg["seed_weeks"],
                )

                # Create workspace linked to TCS
                result = await self.db.execute(
                    select(TeacherWorkspace).where(
                        TeacherWorkspace.teacher_id == teacher.id,
                        TeacherWorkspace.term_class_subject_id == tcs.id,
                    )
                )
                if not result.scalars().first():
                    await self.teacher_service.create_workspace(
                        self.db,
                        teacher_id=teacher.id,
                        term_class_subject_id=tcs.id,
                        is_primary=(
                            cfg["is_primary"] and term == "First Term"
                        ),
                    )

            await self._seed_students(klass, 5, grade_name)

    async def _get_or_create_course(self, subject: Subject, grade: GradeLevel) -> Course:
        result = await self.db.execute(
            select(Course).where(Course.subject_id == subject.id, Course.grade_level_id == grade.id)
        )
        course = result.scalars().first()
        if not course:
            course = Course(
                name=f"{grade.name} {subject.name}",
                subject_id=subject.id,
                grade_level_id=grade.id,
            )
            self.db.add(course)
            await self.db.commit()
            await self.db.refresh(course)
        return course

    async def _get_or_create_class(self, name: str, grade: GradeLevel) -> Class:
        result = await self.db.execute(
            select(Class).where(Class.name == name, Class.grade_level_id == grade.id)
        )
        klass = result.scalars().first()
        if not klass:
            klass = Class(name=name, grade_level_id=grade.id)
            self.db.add(klass)
            await self.db.commit()
            await self.db.refresh(klass)
        return klass

    async def _seed_students(self, klass: Class, count: int, suffix: str):
        """Generate dummy students linked to a class."""
        full_names = [f"Student {suffix}-{i+1}" for i in range(count)]

        grade_name = "SS1"
        if klass.grade_level_id:
            result = await self.db.execute(
                select(GradeLevel).where(GradeLevel.id == klass.grade_level_id)
            )
            grade = result.scalars().first()
            if grade:
                grade_name = grade.name

        for name in full_names:
            student_id = f"ST-{uuid.uuid4().hex[:8]}"
            result = await self.db.execute(
                select(StudentProfile).where(StudentProfile.full_name == name)
            )
            existing = result.scalars().first()
            if not existing:
                student = StudentProfile(
                    student_id=student_id,
                    full_name=name,
                    grade=grade_name,
                    track="General",
                    class_id=str(klass.id),
                    field_of_study="Science" if random.choice([True, False]) else "Arts",
                    language_level="standard",
                    pace_preference="moderate",
                    time_budget_minutes=45,
                )
                self.db.add(student)

        await self.db.commit()

    async def _seed_schemes(
        self, course: Course, *, term: str = "First Term", seed_weeks: bool = True,
    ):
        """Seed TermClassSubject (and optionally SchemeOfWork/LessonPeriods) for a course.

        Returns the TermClassSubject row (created or existing).
        """
        from app.domains.curriculum.models.syllabus import (
            LessonPeriod,
            SchemeOfWork,
            TermClassSubject,
        )

        result = await self.db.execute(
            select(TermClassSubject).where(
                TermClassSubject.course_id == course.id,
                TermClassSubject.term == term,
            )
        )
        tcs = result.scalars().first()
        if tcs:
            return tcs

        logger.info(f"Seeding TCS for {course.name} ({term})...")
        tcs = TermClassSubject(course_id=course.id, term=term, year="2024/2025")
        self.db.add(tcs)
        await self.db.commit()
        await self.db.refresh(tcs)

        if not seed_weeks:
            return tcs

        topics = [
            "Number Bases", "Modular Arithmetic", "Indices and Logarithms", "Sets",
            "Logical Reasoning", "Geometric Construction", "Algebraic Fractions",
            "Variation", "Trigonometry", "Mensuration", "Statistics", "Probability",
        ]

        for week_num, topic in enumerate(topics, 1):
            week = SchemeOfWork(
                term_class_subject_id=tcs.id,
                week_number=week_num,
                title=topic,
                objectives={"goals": [f"Understand {topic}", "Solve problems"]},
            )
            self.db.add(week)
            await self.db.commit()

            for period_num in range(1, 4):
                period = LessonPeriod(
                    scheme_of_work_id=week.id,
                    period_number=period_num,
                )
                self.db.add(period)
        await self.db.commit()
        return tcs
