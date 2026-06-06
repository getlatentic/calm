from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum

from app.shared.json_types import JsonObject


class PlanVersionStatus(str, Enum):
    """Lifecycle of a ``PlanVersion`` row — draft until a teacher approves it."""

    DRAFT = "draft"
    APPROVED = "approved"


@dataclass
class SessionContext:
    session_id: str
    subject: str
    track: str
    grade: str
    term: str
    week: int
    day_index: int
    topic: str
    subtopic: str
    duration_minutes: int
    session_objectives: list[str]
    general_objectives: list[str]
    reference_materials: list[JsonObject]
    theme: str = ""
    performance_objectives: list[str] = field(default_factory=list)
    teacher_activities: list[str] = field(default_factory=list)
    student_activities: list[str] = field(default_factory=list)
    instructional_materials: list[str] = field(default_factory=list)
    evaluation_guide: list[str] = field(default_factory=list)
    textbook_references: list[JsonObject] = field(default_factory=list)
    grounding_mode: str = "manual_linkage"
    # Per-AO curated planning rows (roles, assessments) for the authoritative
    # curated path; populated only when grounding_mode == "manual_linkage".
    curated_objectives: list[JsonObject] = field(default_factory=list)
    entry_behaviour: list[str] = field(default_factory=list)
    average_age: int | None = None


@dataclass
class PlanVersionInfo:
    plan_id: str
    version_id: str
    status: str
