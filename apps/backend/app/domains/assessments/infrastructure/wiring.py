"""Composition root for class-test generation."""

from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyContentSpecifications,
)
from app.domains.assessments.application.diagnostic_service import DiagnosticGenerationService
from app.domains.assessments.infrastructure.repository import ClassTestMaterials


def build_diagnostic_service() -> DiagnosticGenerationService:
    """The class-test generator, reading the class test's stored specification."""
    return DiagnosticGenerationService(
        specifications=SqlAlchemyContentSpecifications(), materials=ClassTestMaterials()
    )
