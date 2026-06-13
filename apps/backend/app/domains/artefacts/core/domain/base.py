"""Pure-domain role contracts for artefact synthesis.

Three orthogonal roles an artefact type may own:

- ``PlanBuilder`` — derive the class-level plan from the session plan, then
  derive the per-learner plan from the class-level plan + learner state.
- ``ArtefactRenderer`` — turn a plan into a persisted manifest (typically the
  async LLM-render step).
- ``PayloadParser`` — load a stored plan/manifest dict back into the typed model.

``ArtefactBuilder`` is the composite for artefact types that own all three
(the only case in production today). Splitting the roles is pre-emptive ISP
work (P4.2) so a future "render-only" or "parse-only" implementer doesn't
have to satisfy unrelated abstract methods or be marked NotImplemented.

Generic over four type parameters — the per-type plan/manifest and the
learner-state shape — so this innermost-layer module imports no other
domain. Each artefact-type implementer binds ``LearnerStateT`` at the
boundary (P4.3). The composite forwards its type parameters to the three
role bases so generic typing stays consistent.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Generic, TypeVar

from pydantic import BaseModel

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.shared.session_plan_view import SessionPlanView

ClassLevelPlanT = TypeVar("ClassLevelPlanT", bound=BaseModel)
LearnerLevelPlanT = TypeVar("LearnerLevelPlanT", bound=BaseModel)
ArtefactManifestT = TypeVar("ArtefactManifestT", bound=BaseModel)
LearnerStateT = TypeVar("LearnerStateT", bound=BaseModel)


class PlanBuilder(ABC, Generic[ClassLevelPlanT, LearnerLevelPlanT, LearnerStateT]):
    """Derive the class-level + per-learner plans from session + learner inputs."""

    artefact_type: ArtefactType

    @abstractmethod
    def build_class_level_plan(
        self,
        *,
        artefact_plan_id: str,
        plan_version_id: str,
        session_plan: SessionPlanView,
    ) -> ClassLevelPlanT:
        raise NotImplementedError

    @abstractmethod
    def build_learner_level_plan(
        self,
        *,
        artefact_plan_id: str,
        class_level_plan: ClassLevelPlanT,
        learner_state: LearnerStateT,
    ) -> LearnerLevelPlanT:
        raise NotImplementedError


class ArtefactRenderer(ABC, Generic[ClassLevelPlanT, LearnerLevelPlanT, ArtefactManifestT]):
    """Render a (class- or learner-level) plan into a persisted artefact manifest."""

    artefact_type: ArtefactType

    @abstractmethod
    async def render_artefact(
        self,
        *,
        artefact_id: str,
        artefact_scope: ArtefactScope,
        plan_version_id: str,
        plan: ClassLevelPlanT | LearnerLevelPlanT,
        job_id: str | None,
    ) -> ArtefactManifestT:
        raise NotImplementedError


class PayloadParser(ABC, Generic[ClassLevelPlanT, LearnerLevelPlanT, ArtefactManifestT]):
    """Parse stored plan/manifest payloads back into their typed models."""

    artefact_type: ArtefactType

    @abstractmethod
    def parse_plan(
        self,
        payload: object,
        *,
        scope: ArtefactScope,
    ) -> ClassLevelPlanT | LearnerLevelPlanT:
        raise NotImplementedError

    @abstractmethod
    def parse_manifest(self, payload: object) -> ArtefactManifestT:
        raise NotImplementedError


class ArtefactBuilder(
    PlanBuilder[ClassLevelPlanT, LearnerLevelPlanT, LearnerStateT],
    ArtefactRenderer[ClassLevelPlanT, LearnerLevelPlanT, ArtefactManifestT],
    PayloadParser[ClassLevelPlanT, LearnerLevelPlanT, ArtefactManifestT],
):
    """Composite role: an artefact type that owns plan + render + parse together.

    The all-three case (the only one today). Implementers that own only one
    or two roles should inherit those bases directly so they don't carry
    abstract methods they have no reason to implement.
    """
