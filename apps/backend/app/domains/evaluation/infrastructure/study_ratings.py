"""The study's ratings read from the tables the import wrote them to."""

from __future__ import annotations

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application.study_ratings import (
    ComparativeJudgement,
    CriterionScore,
    StudyRatings,
)
from app.domains.evaluation.infrastructure.study_rating_models import (
    StudyComparativeJudgement,
    StudyCriterionScore,
)


class SqlAlchemyStudyRatings:
    async def for_note(self, db: AsyncSession, note_id: str) -> StudyRatings:
        scores = await db.execute(
            select(StudyCriterionScore)
            .where(StudyCriterionScore.artefact_id == note_id)
            .order_by(
                StudyCriterionScore.rater,
                StudyCriterionScore.objective_index,
                StudyCriterionScore.criterion_id,
            )
        )
        judgements = await db.execute(
            select(StudyComparativeJudgement)
            .where(
                or_(
                    StudyComparativeJudgement.artefact_a_id == note_id,
                    StudyComparativeJudgement.artefact_b_id == note_id,
                )
            )
            .order_by(
                StudyComparativeJudgement.rater,
                StudyComparativeJudgement.objective_index,
                StudyComparativeJudgement.criterion_id,
            )
        )
        return StudyRatings(
            scores=[
                CriterionScore(
                    rater=row.rater,
                    packet=row.packet,
                    objective_index=row.objective_index,
                    lesson_objective_id=row.lesson_objective_id,
                    criterion_id=row.criterion_id,
                    score=row.score,
                    comment=row.comment,
                )
                for row in scores.scalars()
            ],
            judgements=[
                ComparativeJudgement(
                    rater=row.rater,
                    packet=row.packet,
                    shown_as="A" if row.artefact_a_id == note_id else "B",
                    other_note_id=row.artefact_b_id
                    if row.artefact_a_id == note_id
                    else row.artefact_a_id,
                    objective_index=row.objective_index,
                    criterion_id=row.criterion_id,
                    choice=row.choice,
                    favoured_condition=row.favoured_condition,
                    comment=row.comment,
                )
                for row in judgements.scalars()
            ],
        )
