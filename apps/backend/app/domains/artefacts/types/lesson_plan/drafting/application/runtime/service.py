from __future__ import annotations

import inspect
import logging
import os
from collections.abc import Awaitable, Callable
from dataclasses import asdict
from datetime import datetime, timezone
from time import perf_counter
from typing import TypeVar, cast

import dspy

from app.shared.json_types import JsonObject

from ...domain.generation_inputs import build_run_metadata, prepare_generation_inputs
from ...infrastructure.dspy.modules.generator import (
    LessonGenerationArtifacts,
    LessonGenerationModule,
)
from ..precompute import GenerationMetrics
from .assembly import SessionPlanAssembler
from .diagnostics import DiagnosticLogWriter
from .semantic_validation import SemanticPlanValidator
from .status import DspyStatusLogger, log_timestamp
from .types import GeneratedLessonPlan

StageResultT = TypeVar("StageResultT")


class LessonGenerationService:
    def __init__(self, *, final_writer_mode: str | None = None) -> None:
        self.logger = logging.getLogger(__name__)
        self.model_name = os.getenv("DSPY_MODEL", "openrouter/openai/gpt-oss-120b")
        self.lm = getattr(dspy.settings, "lm", None)
        self.final_writer_mode = (
            final_writer_mode or os.getenv("LESSON_PLAN_FINAL_WRITER_MODE", "chain_of_thought")
        ).strip() or "chain_of_thought"
        self.status_logger = next(
            (
                callback
                for callback in getattr(dspy.settings, "callbacks", []) or []
                if isinstance(callback, DspyStatusLogger)
            ),
            None,
        )
        self.generation_program = LessonGenerationModule(
            final_writer_mode=self.final_writer_mode,
        )
        self.default_evidence_selection_strategy = (
            os.getenv("LESSON_PLAN_EVIDENCE_STRATEGY", "cached").strip() or "cached"
        )
        self.semantic_validator = SemanticPlanValidator(logger=self.logger)
        self.session_plan_assembler = SessionPlanAssembler()
        self.diagnostic_writer = DiagnosticLogWriter()

    async def _run_generation_stage(
        self,
        *,
        stage_name: str,
        runner: Callable[..., StageResultT | Awaitable[StageResultT]],
        strategy: str,
        record_count: int,
        objective_count: int,
        **kwargs: object,
    ) -> StageResultT:
        started_at = perf_counter()
        self.logger.info(
            "%s Lesson-plan stage start: stage=%s selection_mode=%s records=%s objectives=%s",
            log_timestamp(),
            stage_name,
            strategy,
            record_count,
            objective_count,
        )
        result = runner(**kwargs)
        if inspect.isawaitable(result):
            result = await result
        elapsed_ms = round((perf_counter() - started_at) * 1000, 1)
        trajectory = getattr(result, "trajectory", None)
        trajectory_steps = len(trajectory) if isinstance(trajectory, list) else None
        final_reasoning = getattr(result, "final_reasoning", None)
        self.logger.info(
            "%s Lesson-plan stage done: stage=%s selection_mode=%s "
            "elapsed_ms=%s trajectory_steps=%s final_reasoning=%s",
            log_timestamp(),
            stage_name,
            strategy,
            elapsed_ms,
            trajectory_steps if trajectory_steps is not None else "-",
            str(final_reasoning or "-")[:200],
        )
        return cast(StageResultT, result)

    def _build_generation_metrics(
        self,
        *,
        session_subtopic: str,
        artifacts: LessonGenerationArtifacts,
        lm_calls_before: int | None,
    ) -> GenerationMetrics:
        planning_duration_ms = artifacts.planning_duration_ms
        drafting_duration_ms = artifacts.drafting_duration_ms
        total_duration_ms = planning_duration_ms + drafting_duration_ms
        planning_llm_calls = artifacts.planning_result.llm_calls_planning

        total_llm_calls: int | None = None
        if self.status_logger is not None:
            total_llm_calls = max(self.status_logger.lm_call_count() - (lm_calls_before or 0), 0)
        if total_llm_calls is None:
            total_llm_calls = planning_llm_calls + artifacts.drafting_llm_call_estimate
        drafting_llm_calls = max(total_llm_calls - planning_llm_calls, 0)

        return GenerationMetrics(
            subtopic_id=artifacts.planning_result.subtopic_id or session_subtopic or "unknown",
            cached_planning=bool(artifacts.planning_result.from_cache),
            llm_calls_planning=planning_llm_calls,
            llm_calls_drafting=drafting_llm_calls,
            total_llm_calls=total_llm_calls,
            planning_duration_ms=planning_duration_ms,
            drafting_duration_ms=drafting_duration_ms,
            total_duration_ms=total_duration_ms,
            violations=len(artifacts.planning_result.violations),
            is_valid=not any(
                violation.severity == "error" for violation in artifacts.planning_result.violations
            ),
        )

    async def generate(
        self,
        session_context: JsonObject,
        curriculum_context: JsonObject,
        reference_context: list[JsonObject],
        evidence_selection_strategy: str | None = None,
        *,
        raise_on_semantic_failure: bool = True,
    ) -> GeneratedLessonPlan:
        inputs = prepare_generation_inputs(
            session_context=session_context,
            curriculum_context=curriculum_context,
            reference_context=reference_context,
            requested_strategy=evidence_selection_strategy,
            default_strategy=self.default_evidence_selection_strategy,
        )

        lm_calls_before = self.status_logger.lm_call_count() if self.status_logger else None
        artifacts = await self._run_generation_stage(
            stage_name="lesson_plan_generation",
            runner=self.generation_program,
            strategy=inputs.evidence_selection_strategy,
            record_count=len(inputs.textbook_records),
            objective_count=len(inputs.curriculum_objectives),
            request=inputs,
        )
        if not isinstance(artifacts, LessonGenerationArtifacts):
            raise ValueError("lesson_generation_program returned unsupported payload")

        normalized_draft = self.session_plan_assembler.normalize_draft(
            artifacts=artifacts,
            inputs=inputs,
        )
        consistency_checks = self.semantic_validator.collect_issues(
            lesson_plan_objectives=artifacts.lesson_plan_objectives,
            resolved_kcs=artifacts.resolved_kcs,
            step_evidence_by_objective=artifacts.step_evidence_plans,
            global_steps=normalized_draft.global_steps,
            textbook_records=inputs.textbook_records,
            curriculum_context=inputs.curriculum,
        )
        if consistency_checks and raise_on_semantic_failure:
            self.logger.warning(
                "%s lesson-plan semantic validation failed session_id=%s checks=%s",
                log_timestamp(),
                inputs.session.session_id,
                consistency_checks,
            )
            raise ValueError(
                "lesson_plan semantic validation failed: " + "; ".join(consistency_checks)
            )
        session_plan_content = self.session_plan_assembler.build_content(
            session=inputs.session,
            inputs=inputs,
            artifacts=artifacts,
            draft=normalized_draft,
        )

        try:
            session_plan = self.session_plan_assembler.assemble(
                session=inputs.session,
                session_plan_content=session_plan_content,
            )
        except Exception as exc:
            self.logger.exception(
                "session_plan assembly failed",
                extra={"model": self.model_name},
            )
            raise ValueError("session_plan assembly failed") from exc

        run_metadata = build_run_metadata(
            model_name=self.model_name,
            generated_at=datetime.now(timezone.utc).isoformat(),
            inputs=inputs,
            final_writer_mode=self.final_writer_mode,
            dspy_status_logging=self.status_logger is not None,
        )
        generation_metrics = self._build_generation_metrics(
            session_subtopic=inputs.session.subtopic,
            artifacts=artifacts,
            lm_calls_before=lm_calls_before,
        )
        run_metadata["generation_metrics"] = {
            **asdict(generation_metrics),
            "planning_violations": [
                asdict(violation) for violation in artifacts.planning_result.violations
            ],
            "assessment_item_count": len(artifacts.assessment_items),
        }
        run_metadata["semantic_violations"] = list(consistency_checks)
        run_metadata["semantic_valid"] = not consistency_checks

        try:
            run_metadata["diagnostic_log_path"] = self.diagnostic_writer.write(
                session=inputs.session,
                inputs=inputs,
                artifacts=artifacts,
                draft=normalized_draft,
                consistency_checks=consistency_checks,
                session_plan=session_plan,
            )
        except Exception as exc:
            self.logger.warning(
                "%s lesson-plan diagnostic log write failed session_id=%s error=%s",
                log_timestamp(),
                inputs.session.session_id,
                exc,
            )
            run_metadata["diagnostic_log_path"] = None

        return GeneratedLessonPlan(
            session_plan=session_plan,
            run_metadata=run_metadata,
        )
