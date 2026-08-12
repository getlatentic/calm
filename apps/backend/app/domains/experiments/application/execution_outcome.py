"""Map experiment workflow outcomes onto persisted execution status."""

from dataclasses import dataclass

from app.domains.experiments.domain.types import ExecutionErrorCategory, ExecutionStatus
from app.domains.experiments.study_pack.workflow.h1.outcomes import H1Outcome, H1Partial
from app.domains.experiments.study_pack.workflow.h2.outcomes import H2Complete

ExperimentOutcome = H1Outcome | H2Complete


@dataclass(frozen=True)
class ExecutionCompletion:
    """Terminal execution fields chosen from an application outcome."""

    status: ExecutionStatus
    error: str | None = None
    error_category: str | None = None


def completion_for(outcome: ExperimentOutcome) -> ExecutionCompletion:
    """Classify a recorded workflow outcome under the current execution policy."""
    if isinstance(outcome, H1Partial):
        failed_codes = [failure.condition_code.value for failure in outcome.failed_conditions]
        return ExecutionCompletion(
            status=ExecutionStatus.FAILED,
            error=f"conditions failed to generate: {', '.join(failed_codes)}",
            error_category=ExecutionErrorCategory.GENERATION.value,
        )
    return ExecutionCompletion(status=ExecutionStatus.SUCCEEDED)
