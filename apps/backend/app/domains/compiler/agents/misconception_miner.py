from __future__ import annotations

from typing import Any


class MisconceptionMinerAgent:
    """Seed misconceptions from session plan for targeted interventions."""

    def mine(self, session_plan: dict[str, Any]) -> list[str]:
        misconceptions = session_plan.get("misconceptions") or []
        if misconceptions:
            return list(misconceptions)

        objectives = session_plan.get("lesson_plan_objectives") or []
        seeded = []
        for objective in objectives[:2]:
            objective_text = (
                objective.get("objective_text")
                if isinstance(objective, dict)
                else str(objective or "")
            ).strip()
            if objective_text:
                seeded.append(f"Confusing {objective_text.lower()} with a related concept.")
        return seeded
