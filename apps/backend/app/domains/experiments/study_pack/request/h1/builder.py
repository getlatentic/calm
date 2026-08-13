"""Build H1 base-pack generation requests."""

from app.shared.session_plan_view import SessionPlanView

from ...conditions.policies import ConditionProfile
from ..evidence import FigureSource
from ..projection import project_condition_request_fields
from ..schemas import H1StudyPackRequest
from ..sources import LessonSources


class H1StudyPackRequestBuilder:
    """Construct the request used by the H1 C0-C3 generation path."""

    def __init__(self, *, figures: FigureSource = "reference") -> None:
        self._figures = figures

    def build(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        sources: LessonSources,
    ) -> H1StudyPackRequest:
        return H1StudyPackRequest(
            **project_condition_request_fields(
                experiment_id=experiment_id,
                lesson_id=lesson_id,
                session_plan=session_plan,
                profile=profile,
                learner_states={},
                sources=sources,
                figures=self._figures,
            )
        )
