"""An ended experiment's record, read from its runs, its import record and the study's ratings."""

from __future__ import annotations

import uuid

from sqlalchemy import Row, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.evaluation.application.study_results import (
    LessonResults,
    StudyResults,
    objective_means,
    part_1_means,
    part_2_counts,
)
from app.domains.evaluation.infrastructure.models import EvaluationRater
from app.domains.evaluation.infrastructure.study_rating_models import (
    StudyComparativeJudgement,
    StudyCriterionScore,
    StudyRatingDocument,
)
from app.domains.experiments.application.study_record import (
    ComparedLesson,
    DatasetRelease,
    GenerationRecord,
    Provenance,
    RatedSet,
    RaterSchedule,
    StudySource,
)
from app.domains.experiments.domain.study_release import hub_repo
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
    Investigation,
)
from app.domains.experiments.infrastructure.study_import_models import StudyImport

#: A note's condition and draw, through the run that wrote it.
_RUN = (
    ExperimentConditionRun,
    ExperimentConditionRun.experiment_condition_run_id == Artefact.experiment_condition_run_id,
)
_DRAW = (ExperimentExecution, ExperimentExecution.id == ExperimentConditionRun.execution_db_id)
#: The experiment, and so the lesson, a draw belongs to.
_EXPERIMENT = (Experiment, Experiment.id == ExperimentExecution.experiment_db_id)


class SqlAlchemyStudyRecord:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def _study_source(self, investigation_db_id: uuid.UUID) -> StudySource | None:
        record = await self._db.scalar(
            select(StudyImport)
            .join(Investigation, Investigation.investigation_id == StudyImport.investigation_id)
            .where(Investigation.id == investigation_db_id)
        )
        if record is None:
            return None
        return StudySource(
            datasets=[
                DatasetRelease(hub_repo(name), pin["revision"], pin["provenance_sha256"])
                for name, pin in sorted(record.release.items())
            ],
            importer_sha256=record.importer,
            imported_at=record.imported_at,
        )

    async def provenance(
        self, *, experiment_db_id: uuid.UUID, investigation_db_id: uuid.UUID
    ) -> Provenance:
        """The release an imported study came from, and the model and prompt behind each note."""
        runs = await self._db.execute(
            select(
                ExperimentExecution.hypothesis,
                ExperimentConditionRun.model_name,
                ExperimentConditionRun.prompt_version,
                func.count(),
            )
            .join(*_DRAW)
            .where(ExperimentExecution.experiment_db_id == experiment_db_id)
            .group_by(
                ExperimentExecution.hypothesis,
                ExperimentConditionRun.model_name,
                ExperimentConditionRun.prompt_version,
            )
            .order_by(ExperimentExecution.hypothesis, ExperimentConditionRun.prompt_version)
        )
        return Provenance(
            source=await self._study_source(investigation_db_id),
            generation=[GenerationRecord(*row) for row in runs.tuples()],
        )

    async def schedule(self, plan_version_id: str) -> RaterSchedule:
        """Every set returned for the lesson's notes, and the lessons Part 2 compared."""
        rows = await self._db.execute(
            select(
                StudyRatingDocument,
                EvaluationRater.display_name,
                Artefact.student_id,
                ExperimentConditionRun.condition_code,
                ExperimentExecution.attempt_number,
            )
            .join(EvaluationRater, EvaluationRater.id == StudyRatingDocument.rater_db_id)
            .join(Artefact, Artefact.artefact_id == StudyRatingDocument.artefact_a_id)
            .outerjoin(*_RUN)
            .outerjoin(*_DRAW)
            .where(Artefact.plan_version_id == plan_version_id)
            .order_by(
                StudyRatingDocument.part, StudyRatingDocument.rater, StudyRatingDocument.packet
            )
        )
        compared = await self._db.execute(
            select(Experiment.experiment_id, Experiment.experiment_code)
            .where(
                Experiment.plan_version_id.in_(
                    select(Artefact.plan_version_id)
                    .join(
                        StudyRatingDocument,
                        StudyRatingDocument.artefact_a_id == Artefact.artefact_id,
                    )
                    .where(StudyRatingDocument.part == 2)
                )
            )
            .order_by(Experiment.experiment_code)
        )
        return RaterSchedule(
            sets=[
                RatedSet(
                    part=row.part,
                    rater=row.rater,
                    rater_name=rater_name,
                    packet=row.packet,
                    delivery_order=row.delivery_order,
                    note_id=row.artefact_a_id,
                    condition=condition,
                    draw=draw,
                    other_note_id=row.artefact_b_id,
                    learner_id=student_id if row.part == 2 else None,
                    state=row.state,
                    date_completed=row.date_completed,
                )
                for row, rater_name, student_id, condition, draw in rows.all()
            ],
            compared_lessons=[ComparedLesson(*lesson) for lesson in compared.all()],
        )

    async def results(self, plan_version_id: str) -> LessonResults:
        """The lesson's Part 1 scores by condition and its Part 2 choices, described."""
        scores = await self._db.execute(
            select(
                ExperimentConditionRun.condition_code,
                StudyCriterionScore.criterion_id,
                StudyCriterionScore.score,
            )
            .join(Artefact, Artefact.artefact_id == StudyCriterionScore.artefact_id)
            .join(*_RUN)
            .where(Artefact.plan_version_id == plan_version_id)
        )
        judgements = await self._db.execute(
            select(
                StudyComparativeJudgement.criterion_id,
                StudyComparativeJudgement.choice,
                StudyComparativeJudgement.favoured_condition,
            )
            .join(Artefact, Artefact.artefact_id == StudyComparativeJudgement.artefact_a_id)
            .where(Artefact.plan_version_id == plan_version_id)
        )
        return LessonResults(
            part_1=part_1_means(scores.tuples()),
            part_2=part_2_counts(
                (criterion, choice, favoured or "neither")
                for criterion, choice, favoured in judgements.tuples()
            ),
        )

    async def _objective_texts(self, plan_version_ids: set[str]) -> dict[str, str]:
        plans = await self._db.execute(
            select(PlanVersion.session_plan).where(PlanVersion.version_id.in_(plan_version_ids))
        )
        return {
            str(objective["lesson_objective_id"]): str(objective.get("objective_text") or "")
            for (plan,) in plans.tuples()
            for objective in (plan or {}).get("lesson_plan_objectives") or []
        }

    async def _study_scores(self, investigation: uuid.UUID) -> list[Row]:
        """Every Part 1 score in the study, with the lesson and condition of the note it rated."""
        return list(
            (
                await self._db.execute(
                    select(
                        Experiment.experiment_code,
                        Artefact.plan_version_id,
                        StudyCriterionScore.lesson_objective_id,
                        ExperimentConditionRun.condition_code,
                        StudyCriterionScore.criterion_id,
                        StudyCriterionScore.score,
                    )
                    .join(Artefact, Artefact.artefact_id == StudyCriterionScore.artefact_id)
                    .join(*_RUN)
                    .join(*_DRAW)
                    .join(*_EXPERIMENT)
                    .where(Experiment.investigation_db_id == investigation)
                )
            ).all()
        )

    async def _study_judgements(self, investigation: uuid.UUID) -> list[tuple[str, str, str]]:
        """Every Part 2 judgement in the study, by criterion, choice and the note it favoured."""
        rows = await self._db.execute(
            select(
                StudyComparativeJudgement.criterion_id,
                StudyComparativeJudgement.choice,
                StudyComparativeJudgement.favoured_condition,
            )
            .join(Artefact, Artefact.artefact_id == StudyComparativeJudgement.artefact_a_id)
            .join(*_RUN)
            .join(*_DRAW)
            .join(*_EXPERIMENT)
            .where(Experiment.investigation_db_id == investigation)
        )
        return [(criterion, choice, favoured or "neither") for criterion, choice, favoured in rows]

    async def study_results(self, investigation_id: str) -> StudyResults | None:
        """The study's ratings across its lessons, each note placed by the run that wrote it."""
        investigation = await self._db.scalar(
            select(Investigation.id).where(Investigation.investigation_id == investigation_id)
        )
        if investigation is None:
            return None
        scores = await self._study_scores(investigation)
        texts = await self._objective_texts({row.plan_version_id for row in scores})
        return StudyResults(
            part_1=part_1_means(
                (row.condition_code, row.criterion_id, row.score) for row in scores
            ),
            objectives=objective_means(
                (
                    (row.experiment_code, row.lesson_objective_id, row.condition_code, row.score)
                    for row in scores
                ),
                texts,
            ),
            part_2=part_2_counts(await self._study_judgements(investigation)),
        )
