from __future__ import annotations

from app.shared.session_plan_view import SessionPlanView


class ReviewPackMisconceptionSeeder:
    """Seeds fallback misconceptions from the lesson plan when none are explicit."""

    def seed(self, session_plan: SessionPlanView) -> list[str]:
        if session_plan.misconceptions:
            return list(session_plan.misconceptions)

        seeded_misconceptions: list[str] = []
        for objective in session_plan.lesson_plan_objectives[:2]:
            objective_text = (objective.objective_text or "").strip()
            if objective_text:
                seeded_misconceptions.append(
                    f"Confusing {objective_text.lower()} with a related concept."
                )
        return seeded_misconceptions
