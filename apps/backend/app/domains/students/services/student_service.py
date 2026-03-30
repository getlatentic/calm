"""Service to adapt student data for the compiler context."""
from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.students.models.student import StudentProfile


class StudentProfileAdapter:
    """Service to adapt student data for the compiler context."""

    async def get_profile_context(self, db: AsyncSession, student_id: str) -> dict[str, Any]:
        """
        Fetch student profile and format it for the LLM compiler.
        Returns a simplified dictionary focusing on learning preferences.
        """
        result = await db.execute(
            select(StudentProfile).filter(StudentProfile.student_id == student_id)
        )
        student = result.scalars().first()
        if not student:
            return {}

        profile = {
            "name": student.full_name,
            "grade_level": student.grade,
            "language_level": student.language_level or "standard",
            "interests": [],
            "struggle_areas": [],
            "pace_preference": student.pace_preference or "moderate",
        }

        return profile
