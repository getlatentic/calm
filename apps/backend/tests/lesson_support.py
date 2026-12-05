"""A lesson a teacher teaches: a plan on a lesson period of a class workspace they belong to."""

from __future__ import annotations

import uuid

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import LessonPlan
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from tests.membership_support import class_with_teacher


def lesson_taught_by(plan_id: str, teacher_id: uuid.UUID) -> list[object]:
    """The rows that make ``plan_id`` a lesson of ``teacher_id``; add them with FK checks off."""
    class_id = uuid.uuid4()
    offering = TermClassSubject(
        id=uuid.uuid4(),
        course_id=uuid.uuid4(),
        class_id=class_id,
        term="First Term",
        year="2024/2025",
    )
    week = SchemeOfWork(
        id=uuid.uuid4(), term_class_subject_id=offering.id, week_number=1, title="Week 1"
    )
    period = LessonPeriod(id=uuid.uuid4(), scheme_of_work_id=week.id, period_number=1)
    plan = LessonPlan(
        plan_id=plan_id,
        lesson_period_id=period.id,
        title=plan_id,
        subject="Mathematics",
        track="General",
        grade="JSS1",
    )
    return [
        *class_with_teacher(class_id, teacher_id),
        offering,
        week,
        period,
        TeacherWorkspace(teacher_id=teacher_id, term_class_subject_id=offering.id),
        plan,
    ]


def session_plan_payload() -> dict[str, object]:
    """A lesson plan the stored-plan reader accepts."""
    return {
        "plan_id": "LP-TEST-1",
        "session_id": "SESSION-1",
        "subject": "Math",
        "track": "General",
        "grade": "SS1",
        "term": "First Term",
        "week": 1,
        "topic": "Number Bases",
        "subtopic": "Binary Conversion",
        "curriculum_objectives": [
            {
                "curriculum_objective_id": "curr-1",
                "objective_text": "Convert binary numbers to base 10",
                "objective_order": 1,
            }
        ],
        "lesson_plan_objectives": [
            {
                "lesson_objective_id": "obj01",
                "objective_text": "Convert binary numbers to base 10",
                "objective_order": 1,
                "curriculum_objective_id": "curr-1",
                "curriculum_objective_text": "Convert binary numbers to base 10",
                "kc_type": "representation",
                "kc_focus": "Convert binary numbers to base 10",
                "source_form": "base 2",
                "target_form": "base 10",
            }
        ],
        "steps": [
            {
                "step_id": "step-core-01",
                "step_kind": "core",
                "instructional_type": "explain_only",
                "kc_type": "representation",
                "lesson_objective_id": "obj01",
                "title": "Practice",
                "content": "Convert 1010 to base 10.",
                "estimated_minutes": 10,
                "activities": [],
                "blocks": [
                    {
                        "id": "block-exp-01",
                        "type": "explanation",
                        "content": "Convert $1010_2$ to base 10.",
                    },
                    {
                        "id": "block-example-01",
                        "type": "worked_example",
                        "problem": "Convert 1010 in base 2 to base 10.",
                        "steps": [{"label": "Step 1", "content": "Expand using place values."}],
                        "final_answer": "10",
                    },
                    {
                        "id": "block-practice-01",
                        "type": "practice",
                        "question": "Convert 1100 in base 2 to base 10.",
                        "answer": "12",
                        "lesson_objective_id": "obj01",
                    },
                ],
            }
        ],
    }
