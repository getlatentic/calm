"""Records produced when H1 or H2 attempts an experimental condition."""

import uuid
from dataclasses import dataclass

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.domain.types import ConditionCode, Hypothesis

from ..conditions.policies import ConditionProfile
from ..workflow.generated_pack import GeneratedStudyPack


@dataclass(frozen=True)
class CompletedConditionRun:
    """One completed condition and the generated pack to persist for it."""

    execution_db_id: uuid.UUID
    hypothesis: Hypothesis
    condition_code: ConditionCode
    profile: ConditionProfile
    result: GeneratedStudyPack
    plan_version_id: str
    scope: ArtefactScope
    student_id: str | None
    focal_case_db_id: uuid.UUID | None


@dataclass(frozen=True)
class FailedConditionRun:
    """One failed condition and the error to persist for it."""

    execution_db_id: uuid.UUID
    hypothesis: Hypothesis
    condition_code: ConditionCode
    profile: ConditionProfile
    error: str
    student_id: str | None = None
    focal_case_db_id: uuid.UUID | None = None
