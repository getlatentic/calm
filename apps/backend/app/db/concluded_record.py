"""Refuse any flush that would change the record of a lesson whose study has concluded.

A lesson's record is its plan versions and everything made from them: their content, its
approvals and ratings, the class test's questions and the class's answers, and learners'
generation jobs. Once a plan version is concluded none of it changes, whatever route or worker
tries; the one write allowed is the conclusion itself.
"""

from __future__ import annotations

from collections.abc import Iterable

from sqlalchemy import inspect, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from app.domains.artefacts.core.infrastructure.models import Artefact, ContentApproval
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.artefacts.types.post_class_review_pack.infrastructure.models import (
    StudentPackGeneration,
)
from app.domains.assessments.models import (
    ExitTicketSubmission,
    StudyClassworkAnswer,
    StudyClassworkQuestion,
    StudyClassworkScript,
)
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.evaluation.infrastructure.study_rating_models import (
    StudyComparativeJudgement,
    StudyCriterionScore,
    StudyRatingDocument,
)
from app.shared.concluded import ConcludedLessonError

#: Rows that carry the plan version they belong to.
_BY_PLAN_VERSION = (
    Artefact,
    ExitTicketItem,
    ExitTicketSubmission,
    StudentPackGeneration,
    StudyClassworkQuestion,
    StudyClassworkScript,
    StudyClassworkAnswer,
)


def _only_concluding(version: PlanVersion) -> bool:
    """The one change allowed: a version still open becoming concluded."""
    state = inspect(version)
    changed = {attr.key for attr in state.attrs if attr.history.has_changes()}
    return changed == {"concluded_at"} and state.attrs.concluded_at.history.deleted in ([None], [])


def _touched(session: Session) -> Iterable[object]:
    yield from session.new
    yield from session.dirty
    yield from session.deleted


def _concluded(session: Session, plan_version_ids: set[str], plan_ids: set[str]) -> bool:
    if not plan_version_ids and not plan_ids:
        return False
    with session.no_autoflush:
        query = select(PlanVersion.version_id).where(PlanVersion.concluded_at.is_not(None))
        by_version = query.where(PlanVersion.version_id.in_(plan_version_ids))
        by_plan = query.where(PlanVersion.plan_id.in_(plan_ids))
        return (
            session.execute(by_version.limit(1)).first() is not None
            or session.execute(by_plan.limit(1)).first() is not None
        )


def refuse_changes_to_concluded_lessons(session: Session) -> None:
    plan_version_ids: set[str] = set()
    plan_ids: set[str] = set()
    rated_or_approved: set[str] = set()
    for row in _touched(session):
        if isinstance(row, PlanVersion) and not _only_concluding(row):
            # A new version of a concluded plan is a change to that plan's record too.
            plan_version_ids.add(row.version_id)
            plan_ids.add(row.plan_id)
        elif isinstance(row, _BY_PLAN_VERSION) and row.plan_version_id:
            plan_version_ids.add(row.plan_version_id)
        elif isinstance(row, LessonPlan):
            plan_ids.add(row.plan_id)
        elif isinstance(row, ContentApproval | StudyCriterionScore):
            rated_or_approved.add(row.artefact_id)
        elif isinstance(row, StudyComparativeJudgement):
            rated_or_approved |= {row.artefact_a_id, row.artefact_b_id}
        elif isinstance(row, StudyRatingDocument):
            rated_or_approved.add(row.artefact_a_id)
    if rated_or_approved:
        with session.no_autoflush:
            plan_version_ids |= set(
                session.execute(
                    select(Artefact.plan_version_id).where(
                        Artefact.artefact_id.in_(rated_or_approved)
                    )
                ).scalars()
            )
    if _concluded(session, plan_version_ids, plan_ids):
        raise ConcludedLessonError


async def is_concluded(db: AsyncSession, subject_id: str) -> bool:
    """Whether a plan, a plan version or an artefact belongs to a concluded lesson.

    Asked before work that spends — a model call — so a write the guard would refuse is
    never paid for first.
    """
    owning_version = select(Artefact.plan_version_id).where(Artefact.artefact_id == subject_id)
    found = await db.execute(
        select(PlanVersion.version_id)
        .where(PlanVersion.concluded_at.is_not(None))
        .where(
            or_(
                PlanVersion.version_id == subject_id,
                PlanVersion.plan_id == subject_id,
                PlanVersion.version_id.in_(owning_version),
            )
        )
        .limit(1)
    )
    return found.first() is not None
