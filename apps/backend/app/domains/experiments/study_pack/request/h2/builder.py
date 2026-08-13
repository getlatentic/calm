"""Build H2 learner-scoped study-pack requests."""

from app.shared.session_plan_view import SessionPlanView

from ...conditions.policies import ConditionProfile
from ..evidence import FigureSource
from ..projection import project_condition_request_fields
from ..schemas import (
    H2StudyPackRequest,
    ObjectiveLearnerState,
    SessionSignals,
)
from ..sources import LessonSources


class H2StudyPackRequestBuilder:
    """Construct the request used by H2/P0 and H2/P1."""

    def __init__(self, *, figures: FigureSource = "reference") -> None:
        self._figures = figures

    def build(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        base_pack_id: str,
        focal_learner_id: str,
        learner_states: dict[str, ObjectiveLearnerState],
        profile: ConditionProfile,
        session_signals: SessionSignals | None = None,
        sources: LessonSources,
    ) -> H2StudyPackRequest:
        return H2StudyPackRequest(
            **project_condition_request_fields(
                experiment_id=experiment_id,
                lesson_id=lesson_id,
                session_plan=session_plan,
                profile=profile,
                learner_states=learner_states,
                sources=sources,
                figures=self._figures,
            ),
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            session_signals=session_signals,
        )
