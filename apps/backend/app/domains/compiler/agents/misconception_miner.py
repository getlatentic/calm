from __future__ import annotations

from typing import Any


class MisconceptionMinerAgent:
    """Seed misconceptions from Plan IR for targeted interventions."""

    def mine(self, plan_ir: dict[str, Any]) -> list[str]:
        misconceptions = plan_ir.get("misconceptions") or []
        if misconceptions:
            return list(misconceptions)

        objectives = plan_ir.get("objectives") or []
        seeded = []
        for objective in objectives[:2]:
            seeded.append(f"Confusing {objective.lower()} with a related concept.")
        return seeded
