from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import dspy
from pydantic import BaseModel

from app.domains.lesson_generator.dspy.modules.generator import LessonPlanGeneratorModule
from app.domains.lesson_generator.schemas.plan_ir import PlanIR, PlanIRContent


@dataclass
class LessonPlanGenerationResult:
    lesson_plan_markdown: str
    plan_ir: dict[str, Any]
    run_metadata: dict[str, Any]


def _load_schema_hint() -> str:
    schema_path = Path(__file__).resolve().parents[1] / "schemas" / "plan_ir.schema.json"
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    required = schema.get("required", [])
    step_schema = schema["properties"]["steps"]["items"]["properties"]
    step_required = schema["properties"]["steps"]["items"].get("required", [])

    return (
        "Plan IR must be a JSON object with required fields: "
        f"{', '.join(required)}. "
        "Each step must include fields: "
        f"{', '.join(step_required)}. "
        f"Step.type allowed: {', '.join(step_schema['type']['enum'])}."
    )


def _format_context(title: str, payload: dict | list) -> str:
    return f"{title}:\n" + json.dumps(payload, indent=2)


class LessonPlanGenerator:
    def __init__(self) -> None:
        model_name = os.getenv("DSPY_MODEL", "openrouter/openai/gpt-oss-120b")
        self.model_name = model_name
        self.lm = dspy.LM(model=model_name)
        self.module = LessonPlanGeneratorModule()
        self.schema_hint = _load_schema_hint()
        self.logger = logging.getLogger(__name__)

    async def generate(
        self,
        session_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        reference_context: list[dict[str, Any]],
        constraints: dict[str, Any],
    ) -> LessonPlanGenerationResult:
        prompt_constraints = {
            **constraints,
            "detail_level": "high",
            "required_sections": [
                "lesson objectives",
                "key terms",
                "materials",
                "warm-up",
                "main instruction",
                "guided practice",
                "independent practice",
                "checks for understanding",
                "differentiation",
                "exit ticket",
            ],
        }

        with dspy.settings.context(lm=self.lm):
            result = await self.module.acall(
                session_context=_format_context("session", session_context),
                curriculum_context=_format_context("curriculum", curriculum_context),
                reference_context=_format_context("references", reference_context),
                constraints=_format_context("constraints", prompt_constraints),
                schema_hint=self.schema_hint,
            )

        lesson_plan_markdown = result.lesson_plan_markdown.strip()
        plan_ir_content = result.plan_ir_content
        if isinstance(plan_ir_content, BaseModel):
            plan_ir_content = plan_ir_content.model_dump()
        elif isinstance(plan_ir_content, str):
            try:
                plan_ir_content = json.loads(plan_ir_content)
            except json.JSONDecodeError as exc:
                snippet = plan_ir_content[:500]
                self.logger.exception(
                    "plan_ir content parse failed (invalid JSON)",
                    extra={"model": self.model_name, "snippet": snippet},
                )
                raise ValueError("plan_ir content is not valid JSON") from exc
        if not isinstance(plan_ir_content, dict):
            raise ValueError("plan_ir content is not an object")

        try:
            plan_ir_payload = PlanIRContent.model_validate(plan_ir_content).model_dump()
        except Exception as exc:
            self.logger.exception(
                "plan_ir content validation failed",
                extra={"model": self.model_name},
            )
            raise ValueError("plan_ir content validation failed") from exc

        try:
            plan_ir = PlanIR(
                plan_id=f"LP-{session_context['session_id']}",
                session_id=session_context["session_id"],
                subject=session_context["subject"],
                track=session_context["track"],
                grade=session_context["grade"],
                term=session_context["term"],
                week=session_context["week"],
                topic=session_context["topic"],
                subtopic=session_context["subtopic"],
                objectives=plan_ir_payload["objectives"],
                misconceptions=plan_ir_payload.get("misconceptions"),
                steps=plan_ir_payload["steps"],
                assessments=plan_ir_payload.get("assessments"),
            ).model_dump()
        except Exception as exc:
            self.logger.exception(
                "plan_ir assembly failed",
                extra={"model": self.model_name},
            )
            raise ValueError("plan_ir assembly failed") from exc

        run_metadata = {
            "model": self.model_name,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "prompt_inputs": {
                "session_context": session_context,
                "curriculum_context": curriculum_context,
                "reference_context": reference_context,
                "constraints": prompt_constraints,
                "schema_hint": self.schema_hint,
            },
        }

        return LessonPlanGenerationResult(
            lesson_plan_markdown=lesson_plan_markdown,
            plan_ir=plan_ir,
            run_metadata=run_metadata,
        )
