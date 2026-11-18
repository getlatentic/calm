"""What a learner's revision note is adapted to: their state per objective, from their evidence."""

from __future__ import annotations

from calm.learners.building import LearnerStateService
from calm.revision_note.errors import (
    StudentPackGenerationError,
)
from calm.revision_note.learner_state_input import LearnerInputs, learner_inputs_from
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.assessments.models import ExitTicketSubmission
from app.domains.learners.models import LearnerProfile


async def learner_inputs(
    db: AsyncSession, learner_states: LearnerStateService, *, student_id: str, plan_version_id: str
) -> LearnerInputs:
    """The learner's state from their newest exit-assessment submission for the lesson."""
    profile = (
        (await db.execute(select(LearnerProfile).where(LearnerProfile.student_id == student_id)))
        .scalars()
        .first()
    )
    if profile is None:
        raise StudentPackGenerationError("student_not_found")
    submission = (
        (
            await db.execute(
                select(ExitTicketSubmission)
                .where(ExitTicketSubmission.student_id == student_id)
                .where(ExitTicketSubmission.plan_version_id == plan_version_id)
                .order_by(ExitTicketSubmission.created_at.desc())
            )
        )
        .scalars()
        .first()
    )
    if submission is None:
        raise StudentPackGenerationError("diagnostic_not_found")
    state = learner_states.build(
        student_id=student_id,
        student_profile=profile,
        diagnostic_id=submission.diagnostic_id,
        diagnostic_results=submission.results,
    )
    return learner_inputs_from(state)
