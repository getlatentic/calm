from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from app.domains.personalization.validators import validate_program_ir


class PersonalizationService:
    def generate_program_ir(
        self,
        *,
        student_id: str,
        plan_version_id: str,
        plan_ir: dict[str, Any],
        student_profile: dict[str, Any] | None = None,
        diagnostic_id: str | None = None,
        diagnostic_results: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        mastered_steps = set()
        if diagnostic_results:
            mastered_steps = set(diagnostic_results.get("mastered_step_ids", []))

        objectives = plan_ir.get("objectives") or []
        if not objectives:
            raise ValueError("plan_ir_missing_objectives")

        raw_steps = plan_ir.get("steps", [])
        if not raw_steps:
            raise ValueError("plan_ir_missing_steps")

        steps = []
        for step in raw_steps:
            step_id = step.get("step_id")
            status = "skip" if step_id in mastered_steps else "core"
            steps.append(
                {
                    "step_id": step_id,
                    "type": step.get("type"),
                    "status": status,
                    "estimated_minutes": step.get("estimated_minutes"),
                }
            )

        pace_preference = None
        time_budget_minutes = None
        language_level = None
        field_of_study = None
        trade_subject = None
        field_core_subjects = None
        if student_profile:
            pace_preference = student_profile.get("pace_preference")
            time_budget_minutes = student_profile.get("time_budget_minutes")
            language_level = student_profile.get("language_level")
            field_of_study = student_profile.get("field_of_study")
            trade_subject = student_profile.get("trade_subject")
            field_core_subjects = student_profile.get("field_core_subjects")

        if pace_preference in {"slow", "fast"}:
            multiplier = 1.2 if pace_preference == "slow" else 0.8
            for step in steps:
                minutes = step.get("estimated_minutes")
                if isinstance(minutes, (int, float)) and minutes > 0:
                    step["estimated_minutes"] = max(1, int(round(minutes * multiplier)))

        if isinstance(time_budget_minutes, (int, float)) and time_budget_minutes > 0:
            total = sum(
                step.get("estimated_minutes") or 0
                for step in steps
                if isinstance(step.get("estimated_minutes"), (int, float))
            )
            if total > 0:
                ratio = time_budget_minutes / total
                for step in steps:
                    minutes = step.get("estimated_minutes")
                    if isinstance(minutes, (int, float)) and minutes > 0:
                        step["estimated_minutes"] = max(1, int(round(minutes * ratio)))

        program_ir: dict[str, Any] = {
            "program_id": f"PRG-{uuid.uuid4().hex[:12]}",
            "student_id": student_id,
            "plan_version_id": plan_version_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "objectives": objectives,
            "steps": steps,
            "metadata": {
                "policy": "phase-3-mvp",
                "student_profile": {
                    "field_of_study": field_of_study,
                    "trade_subject": trade_subject,
                    "field_core_subjects": field_core_subjects,
                    "language_level": language_level,
                    "pace_preference": pace_preference,
                    "time_budget_minutes": time_budget_minutes,
                },
            },
        }
        if diagnostic_id is not None:
            program_ir["diagnostic_id"] = diagnostic_id

        errors = validate_program_ir(program_ir)
        if errors:
            raise ValueError(f"program_ir_invalid: {errors}")

        return program_ir
