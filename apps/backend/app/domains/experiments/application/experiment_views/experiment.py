"""What the dashboard shows for one experiment, and for a list of them.

The single-experiment and list paths differ only in how the inputs are loaded —
one experiment at a time, or all of them in a constant number of ``IN(...)``
reads — so both end at the same ``experiment_view``.
"""

from __future__ import annotations

from dataclasses import dataclass

from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.experiments.api.schemas import (
    ExperimentDetailResponse,
    ExperimentFocalLearnerOptionResponse,
    ExperimentResponse,
)
from app.domains.experiments.application.c4_governance_service import current_c4_artefact
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.experiment_views.execution import execution_payload
from app.domains.experiments.application.experiment_views.experiment_response import (
    assemble_experiment_response,
    focal_candidate_response,
    matches_experiment_query,
)
from app.domains.experiments.application.experiment_views.readiness import readiness_response
from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.application.loaded_experiment import LoadedExperiment
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.application.results_summary_service import (
    ResultsSummaryApplicationService,
)
from app.domains.experiments.infrastructure.models import Experiment


@dataclass(frozen=True)
class ExperimentView:
    """One experiment as the dashboard shows it, with the focal learners it selected.

    The two travel together because readiness is computed from both: an
    experiment is H2-ready only when every focal learner it names resolved.
    """

    response: ExperimentResponse
    selected_focal_learners: list[ExperimentFocalLearnerOptionResponse]


async def build_experiment_view(
    experiments: ExperimentRepositoryPort,
    *,
    experiment: Experiment,
) -> ExperimentView:
    """Load one experiment's view inputs and render them."""
    context_service = ExperimentContextApplicationService(experiments)
    context = await context_service.get_experiment_context(experiment=experiment)
    executions = await experiments.list_executions_for_experiment(experiment.id)
    focal_learners = await context_service.list_selected_focal_learner_candidates(
        experiment=experiment
    )
    base_pack = await current_c4_artefact(experiments=experiments, experiment=experiment)
    return experiment_view(
        LoadedExperiment(
            experiment=experiment,
            context=context,
            executions=executions,
            focal_learners=focal_learners,
            base_pack=base_pack,
        )
    )


def experiment_view(loaded: LoadedExperiment) -> ExperimentView:
    """Render one loaded experiment, however its inputs were fetched."""
    base_pack = loaded.base_pack
    selected_focal_learners = [
        focal_candidate_response(candidate) for candidate in loaded.focal_learners
    ]
    readiness = readiness_response(
        experiment=loaded.experiment,
        context=loaded.context,
        selected_focal_learners=selected_focal_learners,
        base_pack_artefact_id=None if base_pack is None else base_pack.artefact_id,
        base_pack_approved=(
            base_pack is not None and base_pack.review_status == ArtefactReviewStatus.APPROVED
        ),
    )
    return ExperimentView(
        response=assemble_experiment_response(
            experiment=loaded.experiment,
            context=loaded.context,
            executions=loaded.executions,
            readiness=readiness,
        ),
        selected_focal_learners=selected_focal_learners,
    )


async def build_experiment_detail_view(
    experiments: ExperimentRepositoryPort,
    *,
    experiment: Experiment,
) -> ExperimentDetailResponse:
    """Assemble the ``ExperimentDetailResponse`` for the GET ``/{experiment_id}`` handler."""
    context_service = ExperimentContextApplicationService(experiments)
    executions = await experiments.list_executions_for_experiment(experiment.id)
    execution_payloads = [
        await execution_payload(
            experiments,
            experiment_id=experiment.experiment_id,
            execution=execution,
        )
        for execution in executions
    ]
    latest_summary = None
    if executions:
        latest_summary = await ResultsSummaryApplicationService(experiments).build_results_summary(
            execution_id=executions[0].execution_id
        )
    view = await build_experiment_view(experiments, experiment=experiment)
    await _annotate_evaluation_mode(
        experiments, experiment=experiment, experiment_response=view.response
    )
    await _annotate_investigation_parent(
        experiments, experiment=experiment, experiment_response=view.response
    )
    focal_learner_candidates = [
        focal_candidate_response(candidate)
        for candidate in await context_service.list_focal_learner_candidates(experiment=experiment)
    ]
    return ExperimentDetailResponse(
        experiment=view.response,
        executions=execution_payloads,
        focal_learner_candidates=focal_learner_candidates,
        selected_focal_learners=view.selected_focal_learners,
        latest_summary=latest_summary,
    )


async def list_experiment_views(
    experiments: ExperimentRepositoryPort,
    *,
    filters: ExperimentListFilters,
) -> list[ExperimentResponse]:
    """Render every matching experiment, loading all N sets of view inputs at once.

    Same ``LoadedExperiment`` values and same ``experiment_view`` as the detail
    endpoint — only the loading differs, from ~10 queries per experiment to a
    constant number of ``IN(...)`` reads.
    """
    from app.domains.experiments.application.experiment_list_loader import load_experiment_list
    from app.domains.experiments.application.service import ExperimentApplicationService

    matching = await ExperimentApplicationService(experiments).list_experiments(filters=filters)
    modes = await experiments.evaluation_modes_for_experiments(
        [experiment.id for experiment in matching]
    )
    loaded_experiments = await load_experiment_list(repository=experiments, experiments=matching)
    responses: list[ExperimentResponse] = []
    for loaded in loaded_experiments:
        response = experiment_view(loaded).response
        response.evaluation_mode = modes.get(loaded.experiment.id)
        responses.append(response)
    if filters.query is None or not filters.query.strip():
        return responses
    return [response for response in responses if matches_experiment_query(response, filters.query)]


async def _annotate_evaluation_mode(
    experiments: ExperimentRepositoryPort,
    *,
    experiment: Experiment,
    experiment_response: ExperimentResponse,
) -> None:
    """Look up the evaluation mode for this experiment and attach it to the response."""
    modes = await experiments.evaluation_modes_for_experiments([experiment.id])
    experiment_response.evaluation_mode = modes.get(experiment.id)


async def _annotate_investigation_parent(
    experiments: ExperimentRepositoryPort,
    *,
    experiment: Experiment,
    experiment_response: ExperimentResponse,
) -> None:
    """Attach the parent study's id + code (every experiment has one)."""
    parent = await experiments.get_investigation_by_db_id(experiment.investigation_db_id)
    if parent is not None:
        experiment_response.investigation_id = parent.investigation_id
        experiment_response.investigation_code = parent.investigation_code
