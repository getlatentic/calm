"""Whether a teacher's class workspace still counts: they still teach it.

A teacher teaches a subject of a class while they are a member of the workspace that holds
the class and the workspace's owner has them assigned to that subject. A teacher removed from
a workspace, or from a subject, keeps their class workspaces, because their lesson deliveries
and experiments point at them. Every query that lets a teacher in through a class workspace
adds this condition, so they are let in nowhere they no longer teach.
"""

from __future__ import annotations

from sqlalchemy import ColumnElement, and_, exists, select

from app.domains.school.models.membership import SchoolMember
from app.domains.school.models.structure import Class
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace


def still_teaches() -> ColumnElement[bool]:
    """True for a ``TeacherWorkspace`` its teacher is assigned to, in a workspace they are in."""
    return and_(
        TeacherWorkspace.assigned.is_(True),
        exists(
            select(SchoolMember.id)
            .join(Class, Class.school_id == SchoolMember.school_id)
            .join(TermClassSubject, TermClassSubject.class_id == Class.id)
            .where(
                TermClassSubject.id == TeacherWorkspace.term_class_subject_id,
                SchoolMember.user_id == TeacherWorkspace.teacher_id,
            )
        ),
    )
