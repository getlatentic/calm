"""Composition root for the content catalogue: the registered types and their specs."""

from __future__ import annotations

from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyContentSpecifications,
)
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.infrastructure.type_registry import SqlAlchemyContentTypes


def build_content_catalogue() -> ContentCatalogue:
    return ContentCatalogue(SqlAlchemyContentTypes(), SqlAlchemyContentSpecifications())
