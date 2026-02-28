"""Aggregate model metadata for migrations."""
from app.db.base import Base
from app.domains.compiler.models.compiler import CompilerJob, TutoringPack
from app.domains.curriculum.models.curriculum import (
    ClassSession,
    CurriculumSubtopic,
    CurriculumTopic,
    ReferenceMaterial,
)
from app.domains.events.models.events import Event
from app.domains.personalization.models import (
    AcademicYear,
    Assessment,
    Class,
    Course,
    DiagnosticResult,
    GradeLevel,
    Lesson,
    DeliveryLessonPlan,
    PersonalizedContent,
    SchemeOfWork,
    StudentProfile,
    Subject,
    SyllabusDay,
    SyllabusWeek,
    Teacher,
    TeacherWorkspace,
    Term,
    TutoringProgram,
)
from app.domains.plans.models.plans import LessonPlan, PlanVersion

__all__ = [
    "Base",
    "ClassSession",
    "CompilerJob",
    "CurriculumSubtopic",
    "CurriculumTopic",
    "DiagnosticResult",
    "Event",
    "LessonPlan",
    "PlanVersion",
    "ReferenceMaterial",
    "StudentProfile",
    "TutoringPack",
    "TutoringProgram",
]

# Alembic will use this.
target_metadata = Base.metadata
