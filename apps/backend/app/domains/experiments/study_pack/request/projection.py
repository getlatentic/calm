"""Assemble fields common to the concrete H1 and H2 request contracts."""

from typing import TypedDict

from app.shared.session_plan_view import SessionPlanView

from ..conditions.policies import ConditionProfile
from .artefact import revision_pack_spec
from .evidence import FigureSource, SourceEvidenceProjector
from .lesson import project_lesson_context
from .policy import build_generation_policy
from .schemas import (
    ArtefactSpec,
    GenerationPolicyContext,
    LessonContextForGeneration,
    ObjectiveLearnerState,
    SectionGenerationUnit,
)
from .sources import LessonSources
from .units import SectionGenerationUnitProjector


class ConditionRequestFields(TypedDict):
    """Fields required by both concrete study-pack request contracts."""

    experiment_id: str
    lesson_id: str
    profile: ConditionProfile
    artefact_spec: ArtefactSpec
    policy: GenerationPolicyContext
    lesson_context: LessonContextForGeneration
    units: list[SectionGenerationUnit]


def project_condition_request_fields(
    *,
    experiment_id: str,
    lesson_id: str,
    session_plan: SessionPlanView,
    profile: ConditionProfile,
    learner_states: dict[str, ObjectiveLearnerState],
    sources: LessonSources,
    figures: FigureSource = "reference",
) -> ConditionRequestFields:
    """Assemble common fields without choosing an H1 or H2 request type."""
    units = SectionGenerationUnitProjector(SourceEvidenceProjector(figures=figures)).project(
        plan=session_plan,
        profile=profile,
        learner_states=learner_states,
        sources=sources,
    )
    return {
        "experiment_id": experiment_id,
        "lesson_id": lesson_id,
        "profile": profile,
        "artefact_spec": revision_pack_spec(session_plan.grade or ""),
        "policy": build_generation_policy(profile),
        "lesson_context": project_lesson_context(session_plan, profile),
        "units": units,
    }
