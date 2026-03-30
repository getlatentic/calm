from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.compiler.agents.item_writer import ItemWriterAgent
from app.domains.compiler.agents.misconception_miner import MisconceptionMinerAgent
from app.domains.compiler.models.compiler import StudyPack
from app.domains.compiler.services.artifact_store import ArtifactStore
from app.domains.compiler.validators import validate_pack_manifest
from app.domains.plans.models.plans import PlanVersion

STEP_TYPE_MAP: dict[str, str] = {
    "explain": "explain",
    "example": "example",
    "practice": "practice",
    "check": "check",
    "explain_only": "explain",
    "explain_practice": "practice",
    "explain_example_practice": "example",
}


class CompilerService:
    def __init__(
        self,
        item_writer: ItemWriterAgent | None = None,
        misconception_miner: MisconceptionMinerAgent | None = None,
        artifact_store: ArtifactStore | None = None,
    ) -> None:
        self.item_writer = item_writer or ItemWriterAgent()
        self.misconception_miner = misconception_miner or MisconceptionMinerAgent()
        self.artifact_store = artifact_store or ArtifactStore()
        self.logger = logging.getLogger(__name__)

    async def compile_plan_version(
        self,
        db: AsyncSession,
        plan_version: PlanVersion,
        *,
        job_id: str | None = None,
        student_id: str | None = None,
        program_id: str | None = None,
        program_ir: dict[str, Any] | None = None,
    ) -> StudyPack:
        session_plan = plan_version.session_plan or {}
        if not session_plan:
            raise ValueError("session_plan_missing")

        misconceptions = self.misconception_miner.mine(session_plan)
        plan_steps = {step.get("step_id"): step for step in session_plan.get("steps", [])}
        lesson_objectives = {
            objective.get("lesson_objective_id"): objective
            for objective in session_plan.get("lesson_plan_objectives", [])
            if isinstance(objective, dict) and objective.get("lesson_objective_id")
        }

        if program_ir:
            program_steps = program_ir.get("steps", [])
        else:
            program_steps = [
                {
                    "step_id": step.get("step_id"),
                    "type": step.get("instructional_type"),
                    "status": "review" if step.get("step_kind") == "evaluation" else "core",
                }
                for step in session_plan.get("steps", [])
                if step.get("step_kind") in {"core", "evaluation"}
            ]

        student_profile = {}
        if program_ir:
            student_profile = (program_ir.get("metadata") or {}).get("student_profile") or {}

        item_context = {
            "subject": session_plan.get("subject"),
            "grade": session_plan.get("grade"),
            "term": session_plan.get("term"),
            "week": session_plan.get("week"),
            "topic": session_plan.get("topic"),
            "subtopic": session_plan.get("subtopic"),
            "language_level": student_profile.get("language_level"),
            "pace_preference": student_profile.get("pace_preference"),
            "time_budget_minutes": student_profile.get("time_budget_minutes"),
        }

        steps = []
        for program_step in program_steps:
            if program_step.get("status") == "skip":
                continue
            step_id = program_step.get("step_id")
            step = plan_steps.get(step_id)
            if not step:
                continue
            if step.get("step_kind") not in {"core", "evaluation"}:
                continue
            lesson_objective = lesson_objectives.get(step.get("lesson_objective_id"))
            if step.get("step_kind") == "core" and lesson_objective is None:
                raise ValueError("session_plan_core_step_missing_lesson_objective")
            self.logger.info(
                "LLM step generation started",
                extra={
                    "plan_version_id": plan_version.version_id,
                    "job_id": job_id,
                    "step_id": step.get("step_id"),
                    "step_kind": step.get("step_kind"),
                    "instructional_type": step.get("instructional_type"),
                },
            )
            blocks = await self.item_writer.write_items(
                step,
                lesson_objective,
                item_context,
                student_profile=student_profile,
            )
            self.logger.info(
                "LLM step generation completed",
                extra={
                    "plan_version_id": plan_version.version_id,
                    "job_id": job_id,
                    "step_id": step.get("step_id"),
                    "block_count": len(blocks),
                },
            )
            raw_type = step.get(
                "instructional_type",
                "check" if step.get("step_kind") == "evaluation" else "explain",
            )
            pack_type = STEP_TYPE_MAP.get(raw_type, "explain")
            curriculum_objective_id = (
                lesson_objective.get("curriculum_objective_id")
                if lesson_objective
                else None
            )
            steps.append(
                {
                    "step_id": step.get("step_id"),
                    "step_kind": step.get("step_kind"),
                    "kc_type": step.get("kc_type"),
                    "instructional_type": raw_type,
                    "lesson_objective_id": step.get("lesson_objective_id"),
                    "curriculum_objective_id": curriculum_objective_id,
                    "type": pack_type,
                    "title": step.get("title"),
                    "estimated_minutes": step.get("estimated_minutes"),
                    "blocks": blocks,
                    "status": program_step.get("status", "core"),
                }
            )

        pack_id = f"PK-{uuid.uuid4().hex[:12]}"
        manifest: dict[str, Any] = {
            "pack_id": pack_id,
            "plan_version_id": plan_version.version_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "subject": session_plan.get("subject"),
            "track": session_plan.get("track"),
            "grade": session_plan.get("grade"),
            "term": session_plan.get("term"),
            "week": session_plan.get("week"),
            "topic": session_plan.get("topic"),
            "subtopic": session_plan.get("subtopic"),
            "curriculum_objectives": session_plan.get("curriculum_objectives") or [],
            "lesson_plan_objectives": session_plan.get("lesson_plan_objectives") or [],
            "misconceptions": misconceptions,
            "steps": steps,
            "metadata": {
                "compiler": "phase-2-mvp",
                "job_id": job_id,
            },
        }

        # Pass through NERDC plan-level fields
        for nerdc_key in ("theme", "entry_behaviour", "instructional_materials", "references"):
            value = session_plan.get(nerdc_key)
            if value:
                manifest[nerdc_key] = value

        if program_id:
            manifest["program_id"] = program_id
        if student_id:
            manifest["student_id"] = student_id

        errors = validate_pack_manifest(manifest)
        if errors:
            raise ValueError(f"pack_manifest_invalid: {errors}")

        pack = StudyPack(
            pack_id=pack_id,
            plan_version_id=plan_version.version_id,
            manifest_json=manifest,
            artifact_refs=None,
            student_id=student_id,
            program_id=program_id,
        )
        db.add(pack)
        await db.commit()
        await db.refresh(pack)
        return pack

    async def export_pack(self, db: AsyncSession, pack: StudyPack) -> StudyPack:
        artifact_refs = self.artifact_store.export_pack(pack.pack_id, pack.manifest_json)
        pack.artifact_refs = artifact_refs
        await db.commit()
        await db.refresh(pack)
        return pack
