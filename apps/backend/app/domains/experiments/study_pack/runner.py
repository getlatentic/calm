"""Spec-faithful experiment runner (eval-plan §21).

Runs the conditioned study-pack pipeline once per H1 condition (and per H2/P1
focal learner) and persists each as a fully reproducible ``ExperimentConditionRun``:
the exact condition profile, the deterministic validation outcome, the generated
pack, and model/prompt provenance. Generation is synchronous — this is a research
batch, not a user request — and every LM call is tagged for the replay log.
"""

from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.experiments.domain.types import ConditionCode, ExecutionStatus, Hypothesis
from app.domains.experiments.infrastructure.models import ExperimentConditionRun
from app.domains.experiments.study_pack.profiles import profile_for
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.service import (
    ConditionedGenerationResult,
    ConditionedStudyPackService,
)
from app.domains.experiments.study_pack.study_design import StudyDesignConfig
from app.domains.replay.application.recorder import replay_context
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

PROMPT_VERSION = "study_pack_v1"


def _pack_payload(result: ConditionedGenerationResult) -> JsonObject:
    return {
        "sections": [section.model_dump(mode="json") for section in result.sections],
        "repaired": result.repaired,
        "request_policy": result.request.policy.model_dump(mode="json"),
    }


class ConditionedExperimentRunner:
    """Drives conditioned generation over an execution and persists condition runs."""

    def __init__(self, service: ConditionedStudyPackService | None = None) -> None:
        self.service = service or ConditionedStudyPackService()

    async def run_h1(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        execution_id: str,
        experiment_id: str,
        lesson_id: str,
        session_plan: JsonObject,
        study_config: StudyDesignConfig,
    ) -> list[ExperimentConditionRun]:
        """Generate + persist one condition run per H1 condition (C0-C3)."""
        runs: list[ExperimentConditionRun] = []
        for code in study_config.h1_conditions:
            profile = profile_for(Hypothesis.H1, code)
            with replay_context(
                kind="experiment_condition",
                correlation_id=execution_id,
                experiment_id=experiment_id,
                hypothesis=Hypothesis.H1.value,
                condition_code=code.value,
            ):
                result = await self.service.generate_base(
                    experiment_id=experiment_id,
                    lesson_id=lesson_id,
                    session_plan=session_plan,
                    profile=profile,
                )
            runs.append(
                self._persist_run(
                    db=db,
                    execution_db_id=execution_db_id,
                    hypothesis=Hypothesis.H1,
                    condition_code=code,
                    profile=profile,
                    result=result,
                    learner_id=None,
                    focal_case_db_id=None,
                )
            )
        await db.commit()
        return runs

    async def run_h2_for_learner(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        execution_id: str,
        experiment_id: str,
        lesson_id: str,
        session_plan: JsonObject,
        base_sections: list[StudyPackSectionOutput],
        learner_states: dict[str, ObjectiveLearnerState],
        base_pack_id: str,
        focal_learner_id: str,
        focal_case_db_id: uuid.UUID,
        study_config: StudyDesignConfig,
    ) -> list[ExperimentConditionRun]:
        """Persist P0 (base reused, no LLM) + P1 (personalised) for one focal learner."""
        runs: list[ExperimentConditionRun] = []
        for code in study_config.h2_conditions:
            profile = profile_for(Hypothesis.H2, code)
            if code == ConditionCode.P0:
                result = ConditionedGenerationResult(
                    request=self.service.builder.build_h2_request(
                        experiment_id=experiment_id,
                        lesson_id=lesson_id,
                        session_plan=session_plan,
                        base_pack_id=base_pack_id,
                        focal_learner_id=focal_learner_id,
                        learner_states=learner_states,
                        profile=profile,
                    ),
                    sections=base_sections,
                )
            else:
                with replay_context(
                    kind="experiment_condition",
                    correlation_id=execution_id,
                    experiment_id=experiment_id,
                    hypothesis=Hypothesis.H2.value,
                    condition_code=code.value,
                    learner_id=focal_learner_id,
                ):
                    result = await self.service.personalise(
                        experiment_id=experiment_id,
                        lesson_id=lesson_id,
                        session_plan=session_plan,
                        base_sections=base_sections,
                        learner_states=learner_states,
                        base_pack_id=base_pack_id,
                        focal_learner_id=focal_learner_id,
                        profile=profile,
                    )
            runs.append(
                self._persist_run(
                    db=db,
                    execution_db_id=execution_db_id,
                    hypothesis=Hypothesis.H2,
                    condition_code=code,
                    profile=profile,
                    result=result,
                    learner_id=focal_learner_id,
                    focal_case_db_id=focal_case_db_id,
                )
            )
        await db.commit()
        return runs

    def _persist_run(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        hypothesis: Hypothesis,
        condition_code: ConditionCode,
        profile,
        result: ConditionedGenerationResult,
        learner_id: str | None,
        focal_case_db_id: uuid.UUID | None,
    ) -> ExperimentConditionRun:
        validation = result.validation
        # Generation succeeded; a failed validation is surfaced via the JSON, not a
        # hard failure (keep expert eval unblocked — best-effort, needs_review).
        status = (
            ExecutionStatus.SUCCEEDED.value
            if validation is None or validation.passed
            else "needs_review"
        )
        run = ExperimentConditionRun(
            experiment_condition_run_id=new_public_id(PublicIdPrefix.EXPERIMENT_CONDITION_RUN),
            execution_db_id=execution_db_id,
            focal_case_db_id=focal_case_db_id,
            hypothesis=hypothesis.value,
            condition_code=condition_code.value,
            learner_id=learner_id,
            status=status,
            error_message=None,
            condition_profile_json=profile.model_dump(mode="json"),
            validation_result_json=(validation.model_dump(mode="json") if validation else None),
            generated_pack_json=_pack_payload(result),
            model_name=CONFIG.dspy_model,
            prompt_version=PROMPT_VERSION,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        db.add(run)
        return run
