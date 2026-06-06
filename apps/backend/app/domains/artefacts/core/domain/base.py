"""The pure-domain artefact-builder role contract.

Generic over four type parameters — the per-type plan/manifest and the
learner-state shape — so this innermost-layer module imports no other
domain. The concrete learner-state model lives in ``learner_state`` (its
domain home); each artefact-type implementer binds it as ``LearnerStateT``
at the boundary, keeping the base independent of any sibling domain. The
audit (P4.3) flagged the previous direct import of ``learner_state`` from
this layer as a domain-boundary breach.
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


class ArtefactBuilder(
    ABC, Generic[ClassLevelPlanT, LearnerLevelPlanT, ArtefactManifestT, LearnerStateT]
):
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
