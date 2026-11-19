"""Whether a teacher's class workspace still counts: they are still a member of its workspace.

A teacher removed from a workspace keeps their class workspaces in it, because their lesson
deliveries and experiments point at them. Every query that lets a teacher in through a class
workspace adds this condition, so a removed teacher is let in nowhere.
"""

from __future__ import annotations

from sqlalchemy import ColumnElement, exists, select

from app.domains.school.models.membership import SchoolMember
from app.domains.school.models.structure import Class
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace


def still_a_member() -> ColumnElement[bool]:
    """True for a ``TeacherWorkspace`` row whose teacher belongs to the workspace of its class."""
    return exists(
        select(SchoolMember.id)
        .join(Class, Class.school_id == SchoolMember.school_id)
        .join(TermClassSubject, TermClassSubject.class_id == Class.id)
        .where(
            TermClassSubject.id == TeacherWorkspace.term_class_subject_id,
            SchoolMember.user_id == TeacherWorkspace.teacher_id,
        )
    )
