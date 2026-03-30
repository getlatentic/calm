"""Aggregate model metadata for migrations."""
from app.db.base import Base
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.compiler.models.compiler import CompilerJob, StudyPack
from app.domains.curriculum.models.curriculum import (
    ClassSession,
    CurriculumSubtopic,
    CurriculumTopic,
    ReferenceMaterial,
)
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.curriculum.models.knowledge_components import KnowledgeComponent
from app.domains.curriculum.models.lesson_notes import LessonNote
from app.domains.curriculum.models.mastery import SubtopicMasteryState
from app.domains.curriculum.models.student_responses import StudentItemResponse
from app.domains.curriculum.models.syllabus import (
    LessonDelivery,
    LessonPeriod,
    SchemeOfWork,
    TermClassSubject,
)
from app.domains.curriculum.models.textbook import (
    TextbookPacket,
    TextbookRecord,
    TextbookRecordSubtopic,
    TextbookSeedRun,
)
from app.domains.curriculum.models.themes import CurriculumTheme
from app.domains.events.models.events import Event
from app.domains.personalization.models import PersonalizationProgram
from app.domains.plans.models.plans import LessonPlan, PlanVersion
from app.domains.school.models import (
    AcademicYear,
    Class,
    Course,
    GradeLevel,
    Subject,
    Teacher,
    TeacherWorkspace,
    Term,
)
from app.domains.students.models import StudentProfile

__all__ = [
    "AcademicYear",
    "Base",
    "Class",
    "ClassSession",
    "CompilerJob",
    "Course",
    "CurriculumSubtopic",
    "CurriculumTheme",
    "CurriculumTopic",
    "Event",
    "ExitTicketItem",
    "ExitTicketSubmission",
    "GradeLevel",
    "KnowledgeComponent",
    "LessonDelivery",
    "LessonNote",
    "LessonPeriod",
    "LessonPlan",
    "PersonalizationProgram",
    "PlanVersion",
    "ReferenceMaterial",
    "SchemeOfWork",
    "StudentItemResponse",
    "StudentProfile",
    "StudyPack",
    "Subject",
    "SubtopicMasteryState",
    "Teacher",
    "TeacherWorkspace",
    "Term",
    "TermClassSubject",
    "TextbookPacket",
    "TextbookRecord",
    "TextbookRecordSubtopic",
    "TextbookSeedRun",
]

# Alembic will use this.
target_metadata = Base.metadata
