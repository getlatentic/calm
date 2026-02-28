from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.compiler.agents.item_writer import ItemWriterAgent
from app.domains.compiler.agents.misconception_miner import MisconceptionMinerAgent
from app.domains.compiler.models.compiler import TutoringPack
from app.domains.compiler.services.artifact_store import ArtifactStore
from app.domains.compiler.validators import validate_pack_manifest
from app.domains.plans.models.plans import PlanVersion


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
    ) -> TutoringPack:
        plan_ir = plan_version.plan_ir_json or {}
        if not plan_ir:
            raise ValueError("plan_ir_missing")

        misconceptions = self.misconception_miner.mine(plan_ir)
        plan_steps = {step.get("step_id"): step for step in plan_ir.get("steps", [])}

        if program_ir:
            program_steps = program_ir.get("steps", [])
        else:
            program_steps = [
                {
                    "step_id": step.get("step_id"),
                    "type": step.get("type"),
                    "status": "core",
                }
                for step in plan_ir.get("steps", [])
            ]

        student_profile = {}
        if program_ir:
            student_profile = (program_ir.get("metadata") or {}).get("student_profile") or {}

        item_context = {
            "subject": plan_ir.get("subject"),
            "grade": plan_ir.get("grade"),
            "term": plan_ir.get("term"),
            "week": plan_ir.get("week"),
            "topic": plan_ir.get("topic"),
            "subtopic": plan_ir.get("subtopic"),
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
            self.logger.info(
                "LLM step generation started",
                extra={
                    "plan_version_id": plan_version.version_id,
                    "job_id": job_id,
                    "step_id": step.get("step_id"),
                    "step_type": step.get("type"),
                },
            )
            items = await self.item_writer.write_items(
                step,
                plan_ir.get("objectives", []),
                item_context,
                student_profile=student_profile,
            )
            self.logger.info(
                "LLM step generation completed",
                extra={
                    "plan_version_id": plan_version.version_id,
                    "job_id": job_id,
                    "step_id": step.get("step_id"),
                    "item_count": len(items),
                },
            )
            steps.append(
                {
                    "step_id": step.get("step_id"),
                    "type": step.get("type"),
                    "title": step.get("title"),
                    "estimated_minutes": step.get("estimated_minutes"),
                    "items": items,
                    "status": program_step.get("status", "core"),
                }
            )

        pack_id = f"PK-{uuid.uuid4().hex[:12]}"
        manifest: dict[str, Any] = {
            "pack_id": pack_id,
            "plan_version_id": plan_version.version_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "subject": plan_ir.get("subject"),
            "track": plan_ir.get("track"),
            "grade": plan_ir.get("grade"),
            "term": plan_ir.get("term"),
            "week": plan_ir.get("week"),
            "topic": plan_ir.get("topic"),
            "subtopic": plan_ir.get("subtopic"),
            "objectives": plan_ir.get("objectives") or [],
            "misconceptions": misconceptions,
            "steps": steps,
            "metadata": {
                "compiler": "phase-2-mvp",
                "job_id": job_id,
            },
        }

        if program_id:
            manifest["program_id"] = program_id
        if student_id:
            manifest["student_id"] = student_id

        errors = validate_pack_manifest(manifest)
        if errors:
            raise ValueError(f"pack_manifest_invalid: {errors}")

        pack = TutoringPack(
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

    async def export_pack(self, db: AsyncSession, pack: TutoringPack) -> TutoringPack:
        artifact_refs = self.artifact_store.export_pack(pack.pack_id, pack.manifest_json)
        pack.artifact_refs = artifact_refs
        await db.commit()
        await db.refresh(pack)
        return pack
