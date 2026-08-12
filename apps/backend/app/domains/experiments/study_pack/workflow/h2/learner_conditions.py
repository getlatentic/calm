"""Execute P0 base reuse and P1 personalisation for one focal learner."""

from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.replay.application.recorder import replay_context

from ...conditions.profiles import profile_for
from ..generated_pack import GeneratedStudyPack
from .execution import H2ExecutionContext, H2LearnerContext
from .outcomes import H2LearnerResult
from .personalised_pack import PersonaliseLearnerPack


class GenerateLearnerConditions:
    """Produce P0 and P1 without sharing mutable base sections."""

    def __init__(self, personaliser: PersonaliseLearnerPack) -> None:
        self._personaliser = personaliser

    async def generate(
        self,
        *,
        execution: H2ExecutionContext,
        learner: H2LearnerContext,
    ) -> H2LearnerResult:
        results: dict[ConditionCode, GeneratedStudyPack] = {}
        for code in execution.study_config.h2_conditions:
            profile = profile_for(Hypothesis.H2, code)
            base_sections = [section.model_copy(deep=True) for section in execution.base_sections]
            if profile.personalisation.reuses_base_sections:
                results[code] = GeneratedStudyPack(
                    request=self._personaliser.build_request(
                        experiment_id=execution.experiment_id,
                        lesson_id=execution.lesson_id,
                        session_plan=execution.session_plan,
                        base_pack_id=execution.base_pack_id,
                        focal_learner_id=learner.focal_learner_id,
                        learner_states=learner.learner_states,
                        profile=profile,
                        session_signals=learner.session_signals,
                        sources=execution.sources,
                    ),
                    sections=base_sections,
                )
                continue
            with replay_context(
                kind="experiment_condition",
                correlation_id=execution.execution_id,
                experiment_id=execution.experiment_id,
                plan_version_id=execution.plan_version_id,
                hypothesis=Hypothesis.H2.value,
                condition_code=code.value,
                learner_id=learner.focal_learner_id,
            ):
                results[code] = await self._personaliser.personalise(
                    experiment_id=execution.experiment_id,
                    lesson_id=execution.lesson_id,
                    session_plan=execution.session_plan,
                    base_sections=base_sections,
                    learner_states=learner.learner_states,
                    base_pack_id=execution.base_pack_id,
                    focal_learner_id=learner.focal_learner_id,
                    profile=profile,
                    session_signals=learner.session_signals,
                    sources=execution.sources,
                )
        return H2LearnerResult(results=results)
