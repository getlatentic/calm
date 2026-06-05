"""Shared base classes and reusable field types for Pydantic API contracts.

``StrictRequest`` is the base for **API request bodies**: it forbids unknown
keys (``extra="forbid"``) so clients get a 422 instead of silently-dropped
fields, and strips surrounding whitespace from string inputs. Response models
should keep inheriting ``BaseModel`` directly.
"""

from __future__ import annotations

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field


class StrictRequest(BaseModel):
    """Base for inbound API request bodies — rejects unknown keys."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# A 1-5 Likert rating (e.g. rubric / section scores).
LikertScore = Annotated[int, Field(ge=1, le=5)]

# A 0-2 audit rubric score (source-grounding audit).
AuditScore = Annotated[int, Field(ge=0, le=2)]
