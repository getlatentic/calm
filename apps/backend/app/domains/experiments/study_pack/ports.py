"""The model-backed seams of conditioned generation, as protocols.

Everything here is answered by a language model, so nothing here can run in a
test. Naming the seams lets a caller supply any implementation — the live DSPy
modules in production, a stand-in offline — without a test having to mimic the
shape of a concrete class it does not otherwise care about.

Keeping them together also makes the rule visible: a collaborator in this file
performs I/O when it is CALLED, and its implementations open a client when they
are CONSTRUCTED. ``ConditionedStudyPackService`` therefore requires them rather
than defaulting to one, so a caller that forgets fails at construction with a
missing argument instead of at request time with an authentication error.
"""

from __future__ import annotations

from typing import Protocol

from app.domains.experiments.study_pack.profiles import ValidationCheck
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.validator import CheckResult


class SectionGenerator(Protocol):
    """Writes a section for one generation unit, and repairs one that failed."""

    async def generate_pack(
        self, *, request: StudyPackGenerationRequest
    ) -> list[StudyPackSectionOutput]: ...

    async def generate_section(
        self, *, request: StudyPackGenerationRequest, unit: StudyPackGenerationUnit
    ) -> StudyPackSectionOutput: ...

    async def repair_section(
        self,
        *,
        request: StudyPackGenerationRequest,
        unit: StudyPackGenerationUnit,
        failed_section: StudyPackSectionOutput,
        issues: list[str],
    ) -> StudyPackSectionOutput: ...


class SectionPersonaliser(Protocol):
    """Adapts an approved base section to one learner's objective state."""

    async def personalise_section(
        self,
        *,
        request: StudyPackGenerationRequest,
        unit: StudyPackGenerationUnit,
        base_section: StudyPackSectionOutput,
        learner_state: ObjectiveLearnerState,
    ) -> StudyPackSectionOutput: ...


class SectionCritic(Protocol):
    """Reads generated sections against the teaching evidence behind them."""

    async def review(
        self,
        *,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        checks: tuple[ValidationCheck, ...],
    ) -> list[CheckResult]: ...


class SectionReviser(Protocol):
    """Edits a flagged section in place rather than rewriting it whole."""

    async def revise(
        self, *, section: StudyPackSectionOutput, findings: list[str]
    ) -> StudyPackSectionOutput: ...
