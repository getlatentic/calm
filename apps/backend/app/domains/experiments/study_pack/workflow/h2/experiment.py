"""Run and record one complete H2 experiment execution."""

from typing import Protocol

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.application.store import ExperimentStoreFactory
from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.shared.session_plan_view import SessionPlanView

from ...condition_runs.records import CompletedConditionRun
from ...condition_runs.store import record_condition_runs
from ...conditions.policies import ConditionProfile
from ...conditions.profiles import condition_codes, profile_for
from ...request.schemas import H2StudyPackRequest, ObjectiveLearnerState, SessionSignals
from ...request.sources import LessonSources
from ...section.schemas import StudyPackSectionOutput
from ..generated_pack import GeneratedStudyPack
from ..progress import report_learner_packs
from .execution import FocalLearner, H2ExperimentInput
from .outcomes import H2Complete, LearnerPacks

CohortPacks = list[tuple[FocalLearner, LearnerPacks]]


class LearnerPackPersonaliser(Protocol):
    """Adapts the approved base to one learner, and builds the request it ran under."""

    def build_request(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        learner_states: dict[str, ObjectiveLearnerState],
        base_pack_id: str,
        focal_learner_id: str,
        profile: ConditionProfile,
        session_signals: SessionSignals | None = None,
        sources: LessonSources,
    ) -> H2StudyPackRequest: ...

    async def personalise(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        base_sections: list[StudyPackSectionOutput],
        learner_states: dict[str, ObjectiveLearnerState],
        base_pack_id: str,
        focal_learner_id: str,
        profile: ConditionProfile,
        session_signals: SessionSignals | None = None,
        sources: LessonSources,
    ) -> GeneratedStudyPack: ...


class H2Experiment:
    """Execute every focal learner, then record the complete H2 batch."""

    def __init__(
        self,
        *,
        personaliser: LearnerPackPersonaliser,
        open_store: ExperimentStoreFactory,
    ) -> None:
        self._personaliser = personaliser
        self._open_store = open_store

    async def run(self, *, experiment: H2ExperimentInput) -> H2Complete:
        """Copy the approved base for P0, personalise it for P1, save the whole cohort."""
        cohort_packs: CohortPacks = []
        for learner in experiment.learners:
            packs: LearnerPacks = {
                ConditionCode.P0: self._copy_base_pack(experiment, learner),
                ConditionCode.P1: await self._personalise_pack(experiment, learner),
            }
            report_learner_packs(learner.focal_learner_id)
            cohort_packs.append((learner, packs))

        await self._save_condition_runs(experiment, cohort_packs)
        return H2Complete(
            completed_learners=tuple(learner.focal_learner_id for learner in experiment.learners),
            completed_conditions=condition_codes(Hypothesis.H2),
        )

    def _copy_base_pack(
        self,
        experiment: H2ExperimentInput,
        learner: FocalLearner,
    ) -> GeneratedStudyPack:
        """P0: the approved base copied for this learner. No model runs.

        It still builds its own request, so P0's condition run records the profile
        P0 ran under rather than the one that personalised P1.
        """
        return GeneratedStudyPack(
            request=self._personaliser.build_request(
                experiment_id=experiment.run.experiment_id,
                lesson_id=experiment.run.plan_version_id,
                session_plan=experiment.lesson.session_plan,
                base_pack_id=experiment.base_pack.pack_id,
                focal_learner_id=learner.focal_learner_id,
                learner_states=learner.learner_states,
                profile=profile_for(Hypothesis.H2, ConditionCode.P0),
                session_signals=learner.session_signals,
                sources=experiment.lesson.sources,
            ),
            sections=_own_copy(experiment.base_pack.sections),
        )

    async def _personalise_pack(
        self,
        experiment: H2ExperimentInput,
        learner: FocalLearner,
    ) -> GeneratedStudyPack:
        """P1: the approved base adapted to this learner's objective states."""
        return await self._personaliser.personalise(
            experiment_id=experiment.run.experiment_id,
            lesson_id=experiment.run.plan_version_id,
            session_plan=experiment.lesson.session_plan,
            base_sections=_own_copy(experiment.base_pack.sections),
            learner_states=learner.learner_states,
            base_pack_id=experiment.base_pack.pack_id,
            focal_learner_id=learner.focal_learner_id,
            profile=profile_for(Hypothesis.H2, ConditionCode.P1),
            session_signals=learner.session_signals,
            sources=experiment.lesson.sources,
        )

    async def _save_condition_runs(
        self,
        experiment: H2ExperimentInput,
        cohort_packs: CohortPacks,
    ) -> None:
        """Save every learner's conditions as one atomic observation batch."""
        run = experiment.run
        completed = [
            CompletedConditionRun(
                execution_db_id=run.execution_db_id,
                hypothesis=Hypothesis.H2,
                condition_code=condition,
                profile=profile_for(Hypothesis.H2, condition),
                result=pack,
                plan_version_id=run.plan_version_id,
                scope=ArtefactScope.LEARNER_LEVEL,
                student_id=learner.focal_learner_id,
                focal_case_db_id=learner.focal_case_db_id,
            )
            for learner, packs in cohort_packs
            for condition, pack in packs.items()
        ]

        await record_condition_runs(self._open_store, completed=completed)


def _own_copy(sections: list[StudyPackSectionOutput]) -> list[StudyPackSectionOutput]:
    """Deep copies, so one condition run can never write into another's sections."""
    return [section.model_copy(deep=True) for section in sections]
