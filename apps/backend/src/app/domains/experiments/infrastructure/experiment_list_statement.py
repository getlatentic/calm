"""The SQL behind the experiments dashboard list: every filter and the text search in one query.

Filtering in the database is what lets the list be served a page at a time: the page and the
total are cut from the same filtered rows.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import ColumnElement, Select, SQLColumnExpression, and_, exists, or_, select

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.curriculum.models.curriculum import CurriculumSubtopic
from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.infrastructure.models import Experiment, ExperimentExecution
from app.domains.school.models.core import Subject
from app.domains.school.models.structure import Class, Course, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import LessonPeriod, TeacherWorkspace
from app.domains.users.models import User


def experiment_list_statement(filters: ExperimentListFilters) -> Select[Any]:
    """Experiments matching ``filters``, newest first, one row each."""
    statement = (
        select(Experiment)
        .join(TeacherWorkspace, Experiment.teacher_workspace_id == TeacherWorkspace.id)
        .outerjoin(TermClassSubject, TeacherWorkspace.term_class_subject_id == TermClassSubject.id)
        .outerjoin(Class, TermClassSubject.class_id == Class.id)
        .order_by(Experiment.created_at.desc(), Experiment.id.asc())
    )
    if filters.workspace_id is not None:
        statement = statement.where(Experiment.teacher_workspace_id == filters.workspace_id)
    if filters.plan_version_id is not None:
        statement = statement.where(Experiment.plan_version_id == filters.plan_version_id)
    if filters.teacher_id is not None:
        statement = statement.where(TeacherWorkspace.teacher_id == filters.teacher_id)
    if filters.school_id is not None:
        statement = statement.where(Class.school_id == filters.school_id)
    if filters.experiment_code:
        statement = statement.where(
            Experiment.experiment_code.icontains(filters.experiment_code.strip(), autoescape=True)
        )
    if filters.hypothesis is not None or filters.status is not None:
        statement = statement.where(_execution_match(filters))
    if filters.query and filters.query.strip():
        statement = _searched(statement, filters.query.strip())
    return statement


def _execution_match(filters: ExperimentListFilters) -> ColumnElement[bool]:
    """An execution in the hypothesis and status asked for.

    Asked for a hypothesis alone, an experiment not yet run also matches, so a researcher can find
    it and start that hypothesis; a status asks for runs that reached it.
    """
    conditions = [ExperimentExecution.experiment_db_id == Experiment.id]
    if filters.hypothesis is not None:
        conditions.append(ExperimentExecution.hypothesis == filters.hypothesis.value)
    if filters.status is not None:
        conditions.append(ExperimentExecution.status == filters.status)
    has_match = exists().where(and_(*conditions))
    if filters.status is not None:
        return has_match
    never_run = ~exists().where(ExperimentExecution.experiment_db_id == Experiment.id)
    return or_(has_match, never_run)


def _searched(statement: Select[Any], text: str) -> Select[Any]:
    """Experiments with ``text`` in a field the list shows: code, lesson, workspace or version."""
    session_plan = PlanVersion.session_plan
    fields: list[SQLColumnExpression[str | None]] = [
        Experiment.experiment_code,
        School.name,
        Class.name,
        Subject.name,
        TermClassSubject.term,
        User.full_name,
        LessonPeriod.title,
        CurriculumSubtopic.title,
        LessonPlan.title,
        PlanVersion.version_id,
        session_plan["title"].as_string(),
        session_plan["subtopic"].as_string(),
    ]
    return (
        statement.outerjoin(School, Class.school_id == School.id)
        .outerjoin(Course, TermClassSubject.course_id == Course.id)
        .outerjoin(Subject, Course.subject_id == Subject.id)
        .outerjoin(User, TeacherWorkspace.teacher_id == User.id)
        .outerjoin(LessonPeriod, Experiment.lesson_period_id == LessonPeriod.id)
        .outerjoin(CurriculumSubtopic, LessonPeriod.subtopic_id == CurriculumSubtopic.subtopic_id)
        .outerjoin(PlanVersion, Experiment.plan_version_id == PlanVersion.version_id)
        .outerjoin(LessonPlan, PlanVersion.plan_id == LessonPlan.plan_id)
        .where(or_(*(field.icontains(text, autoescape=True) for field in fields)))
    )
