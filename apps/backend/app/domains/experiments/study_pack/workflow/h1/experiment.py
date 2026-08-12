"""Run and record one complete H1 experiment execution."""

from typing import Protocol

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.replay.application.recorder import replay_context
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView

from ...condition_runs.records import CompletedConditionRun, FailedConditionRun
from ...condition_runs.transaction import OpenConditionRunTransaction
from ...conditions.profiles import ConditionProfile, profile_for
from ...conditions.study_design import StudyDesignConfig
from ...request.sources import LessonSources
from ..generated_pack import GeneratedStudyPack
from .execution import H1ExperimentInput, ProgressSink
from .outcomes import (
    H1ConditionFamilyResult,
    H1ConditionOutcome,
    H1Outcome,
    H1Partial,
    experiment_outcome,
)


class ConditionPackGeneration(Protocol):
    """Produce the pack observed for one H1 condition."""

    async def generate(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        sources: LessonSources,
    ) -> GeneratedStudyPack: ...


class H1Experiment:
    """Execute the H1 condition family and record its condition grid."""

    def __init__(
        self,
        *,
        condition_packs: ConditionPackGeneration,
        open_transaction: OpenConditionRunTransaction,
    ) -> None:
        self._condition_packs = condition_packs
        self._open_transaction = open_transaction

    async def run(
        self,
        *,
        experiment_input: H1ExperimentInput,
    ) -> H1Outcome:
        """Generate the H1 grid and record its observations."""
        execution = experiment_input.execution
        report = experiment_input.on_progress or _ignore_progress
        conditions_to_generate = _conditions_requiring_generation(execution.study_config)
        _report_start(report, generation_count=len(conditions_to_generate))

        generated: dict[ConditionCode, GeneratedStudyPack] = {}
        failures: dict[ConditionCode, str] = {}
        for index, code in enumerate(conditions_to_generate, start=1):
            profile = profile_for(Hypothesis.H1, code)
            try:
                with replay_context(
                    kind="experiment_condition",
                    correlation_id=execution.execution_id,
                    experiment_id=execution.experiment_id,
                    plan_version_id=execution.plan_version_id,
                    hypothesis=Hypothesis.H1.value,
                    condition_code=code.value,
                ):
                    generated[code] = await self._condition_packs.generate(
                        experiment_id=execution.experiment_id,
                        lesson_id=execution.lesson_id,
                        session_plan=execution.session_plan,
                        profile=profile,
                        sources=execution.sources,
                    )
            except Exception as exc:  # noqa: BLE001 - conditions fail independently
                failures[code] = str(exc)
            _report_generation(
                report,
                code=code,
                index=index,
                generation_count=len(conditions_to_generate),
                failures=failures,
            )

        condition_results = H1ConditionFamilyResult(
            outcomes=[
                _condition_outcome(code, generated=generated, failures=failures)
                for code in execution.study_config.h1_conditions
            ],
            generation_count=len(conditions_to_generate),
        )
        outcome = experiment_outcome(condition_results)
        await self._record_condition_runs(
            experiment_input=experiment_input,
            results=condition_results,
        )
        _report_completion(report, outcome=outcome, result=condition_results)
        return outcome

    async def _record_condition_runs(
        self,
        *,
        experiment_input: H1ExperimentInput,
        results: H1ConditionFamilyResult,
    ) -> None:
        """Record every successful and failed condition as one atomic observation batch."""
        completed = [
            CompletedConditionRun(
                execution_db_id=experiment_input.execution.execution_db_id,
                hypothesis=Hypothesis.H1,
                condition_code=condition.code,
                profile=condition.profile,
                result=condition.result,
                plan_version_id=experiment_input.execution.plan_version_id,
                scope=ArtefactScope.CLASS_LEVEL,
                student_id=None,
                focal_case_db_id=None,
            )
            for condition in results.outcomes
            if condition.result is not None
        ]
        failed = [
            FailedConditionRun(
                execution_db_id=experiment_input.execution.execution_db_id,
                hypothesis=Hypothesis.H1,
                condition_code=condition.code,
                profile=condition.profile,
                error=condition.error,
            )
            for condition in results.outcomes
            if condition.error is not None
        ]

        async with self._open_transaction() as transaction:
            await transaction.add_completed(runs=completed)
            for run in failed:
                transaction.add_failed(run=run)
            await transaction.commit()


def _conditions_requiring_generation(study_config: StudyDesignConfig) -> list[ConditionCode]:
    return [
        code
        for code in study_config.h1_conditions
        if profile_for(Hypothesis.H1, code).reuses_generation_from is None
    ]


def _condition_outcome(
    code: ConditionCode,
    *,
    generated: dict[ConditionCode, GeneratedStudyPack],
    failures: dict[ConditionCode, str],
) -> H1ConditionOutcome:
    profile = profile_for(Hypothesis.H1, code)
    generation_source = profile.reuses_generation_from or code
    if generation_source in failures:
        return H1ConditionOutcome(
            code=code,
            profile=profile,
            error=failures[generation_source],
        )
    result = generated.get(generation_source)
    if result is None:
        raise ValueError(
            f"condition {code.value} reuses {generation_source.value}, "
            "which produced no generation result"
        )
    return H1ConditionOutcome(code=code, profile=profile, result=result)


def _report_start(report: ProgressSink, *, generation_count: int) -> None:
    report(
        {
            "type": "start",
            "phase": "generation",
            "done": 0,
            "total": generation_count,
            "message": f"Generating {generation_count} study pack(s)…",
        }
    )


def _report_generation(
    report: ProgressSink,
    *,
    code: ConditionCode,
    index: int,
    generation_count: int,
    failures: dict[ConditionCode, str],
) -> None:
    report(
        {
            "type": "progress",
            "phase": "generation",
            "done": index,
            "total": generation_count,
            "message": (
                f"{code.value} generation failed"
                if code in failures
                else f"Generated study pack {code.value}"
            ),
        }
    )


def _report_completion(
    report: ProgressSink,
    *,
    outcome: H1Outcome,
    result: H1ConditionFamilyResult,
) -> None:
    if isinstance(outcome, H1Partial):
        event: JsonObject = {
            "type": "done",
            "phase": "generation",
            "done": len(outcome.completed_conditions),
            "total": len(result.outcomes),
            "message": (f"{len(outcome.failed_conditions)} condition(s) failed — retry available"),
        }
    else:
        event = {
            "type": "done",
            "phase": "generation",
            "done": result.generation_count,
            "total": result.generation_count,
            "message": (f"{len(outcome.completed_conditions)} study pack(s) generated (C0–C4)"),
        }
    report(event)


def _ignore_progress(_event: JsonObject) -> None:
    """Default progress sink for non-streaming callers."""
