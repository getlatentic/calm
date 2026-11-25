"""The class note a self-study note adapts: the one the published study personalised.

The study's learner notes (P1) were made from the approved C3 note of each experiment's first
draw, approved by the researcher in the teacher's place. A self-study note starts from that
same note, so what a visitor reads is the study's own material adapted to their answers.
"""

from __future__ import annotations

from calm.specification.types import ArtefactReviewStatus, ArtefactScope
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.experiments.application.h2_base_pack import first_draw_c3_run
from app.domains.experiments.infrastructure.models import Experiment
from app.domains.experiments.infrastructure.published_study import SqlAlchemyPublishedStudy
from app.domains.experiments.infrastructure.repository import ExperimentRepository


async def _first_draw_note(
    experiments: ExperimentRepository, experiment: Experiment
) -> Artefact | None:
    executions = await experiments.list_executions_for_experiment(experiment.id)
    runs = {e.id: await experiments.list_condition_runs(e.id) for e in executions}
    run = first_draw_c3_run(executions, runs)
    if run is None:
        return None
    return await experiments.current_artefact_for_condition_run(run.experiment_condition_run_id)


async def study_class_notes(db: AsyncSession) -> dict[str, Artefact]:
    """Each published lesson's approved study note by plan version; a lesson without one is out."""
    experiments = ExperimentRepository(db)
    notes: dict[str, Artefact] = {}
    for experiment in await SqlAlchemyPublishedStudy(db).lesson_experiments():
        lesson = experiment.plan_version_id
        if lesson is None or lesson in notes:
            continue
        note = await _first_draw_note(experiments, experiment)
        if (
            note is not None
            and note.review_status == ArtefactReviewStatus.APPROVED
            and note.scope == ArtefactScope.CLASS_LEVEL.value
        ):
            notes[lesson] = note
    return notes


async def study_class_note(db: AsyncSession, plan_version_id: str) -> Artefact | None:
    """One published lesson's approved study note, or None when it has none."""
    return (await study_class_notes(db)).get(plan_version_id)
