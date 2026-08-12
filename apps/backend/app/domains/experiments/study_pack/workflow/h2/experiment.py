"""Run and record one complete H2 experiment execution."""

from typing import Protocol

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.domain.types import Hypothesis

from ...condition_runs.records import CompletedConditionRun
from ...condition_runs.transaction import OpenConditionRunTransaction
from ...conditions.profiles import profile_for
from .execution import H2ExecutionContext, H2ExperimentInput, H2LearnerContext
from .outcomes import H2Complete, H2LearnerOutcome, H2LearnerResult


class LearnerConditionGeneration(Protocol):
    """Produce every H2 condition for one focal learner."""

    async def generate(
        self,
        *,
        execution: H2ExecutionContext,
        learner: H2LearnerContext,
    ) -> H2LearnerResult: ...


class H2Experiment:
    """Execute every focal learner, then record the complete H2 batch."""

    def __init__(
        self,
        *,
        learners: LearnerConditionGeneration,
        open_transaction: OpenConditionRunTransaction,
    ) -> None:
        self._learners = learners
        self._open_transaction = open_transaction

    async def run(
        self,
        *,
        experiment_input: H2ExperimentInput,
    ) -> H2Complete:
        """Generate every learner condition, record the batch, and return completion."""
        learner_outcomes = await self._generate_learner_outcomes(experiment_input)
        await self._record_condition_runs(
            experiment_input=experiment_input,
            outcomes=learner_outcomes,
        )
        return H2Complete(
            completed_learners=tuple(
                learner.focal_learner_id for learner in experiment_input.learners
            ),
            completed_conditions=tuple(experiment_input.execution.study_config.h2_conditions),
        )

    async def _generate_learner_outcomes(
        self,
        experiment_input: H2ExperimentInput,
    ) -> list[H2LearnerOutcome]:
        """Finish every focal learner before allowing the condition batch to be recorded."""
        return [
            H2LearnerOutcome(
                learner=learner,
                result=await self._learners.generate(
                    execution=experiment_input.execution,
                    learner=learner,
                ),
            )
            for learner in experiment_input.learners
        ]

    async def _record_condition_runs(
        self,
        *,
        experiment_input: H2ExperimentInput,
        outcomes: list[H2LearnerOutcome],
    ) -> None:
        """Record every learner-condition result as one atomic observation batch."""
        completed = [
            CompletedConditionRun(
                execution_db_id=experiment_input.execution.execution_db_id,
                hypothesis=Hypothesis.H2,
                condition_code=code,
                profile=profile_for(Hypothesis.H2, code),
                result=outcome.result.results[code],
                plan_version_id=experiment_input.execution.plan_version_id,
                scope=ArtefactScope.LEARNER_LEVEL,
                student_id=outcome.learner.focal_learner_id,
                focal_case_db_id=outcome.learner.focal_case_db_id,
            )
            for outcome in outcomes
            for code in experiment_input.execution.study_config.h2_conditions
        ]

        async with self._open_transaction() as transaction:
            await transaction.add_completed(runs=completed)
            await transaction.commit()
