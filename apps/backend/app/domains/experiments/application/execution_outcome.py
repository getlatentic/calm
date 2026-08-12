"""Decide what an execution row ends as, given what its workflow returned."""

from dataclasses import dataclass

from app.domains.experiments.domain.types import ExecutionErrorCategory, ExecutionStatus
from app.domains.experiments.study_pack.workflow.h1.outcomes import (
    AllConditionsGenerated,
    H1Verdict,
    SomeConditionsFailed,
)
from app.domains.experiments.study_pack.workflow.h2.outcomes import H2Complete

ExperimentOutcome = H1Verdict | H2Complete


@dataclass(frozen=True)
class CompletionStatus:
    """The fields a finished execution is stored with, and the line it reports."""

    status: ExecutionStatus
    summary: str
    error: str | None = None
    error_category: str | None = None


def completion_status_for(outcome: ExperimentOutcome) -> CompletionStatus:
    """Judge a recorded workflow outcome under the current execution policy.

    Every case returns and none is a catch-all, so an outcome added to
    ``ExperimentOutcome`` fails type-check here rather than defaulting to one.
    """
    match outcome:
        case SomeConditionsFailed(failed_conditions=failures):
            failed_codes = [failure.condition_code.value for failure in failures]
            return CompletionStatus(
                status=ExecutionStatus.FAILED,
                summary=f"{len(failed_codes)} condition(s) failed — retry available",
                error=f"conditions failed to generate: {', '.join(failed_codes)}",
                error_category=ExecutionErrorCategory.GENERATION.value,
            )
        case AllConditionsGenerated(completed_conditions=conditions):
            return CompletionStatus(
                status=ExecutionStatus.SUCCEEDED,
                summary=f"{len(conditions)} study pack(s) generated",
            )
        case H2Complete(completed_learners=learners):
            return CompletionStatus(
                status=ExecutionStatus.SUCCEEDED,
                summary=f"{len(learners)} learner(s) personalised (P0/P1)",
            )
