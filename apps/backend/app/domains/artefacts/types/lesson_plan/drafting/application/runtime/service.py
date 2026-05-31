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
from ...infrastructure.dspy.modules.whole_lesson_generator import (
    WholeLessonArtifacts,
    WholeLessonGenerationModule,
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
        # No-linkage (curriculum_only) layer: single-call monolithic drafter +
        # bounded refine loop (the bake-off winner for ungrounded/cold-start).
        self.no_linkage_program = WholeLessonGenerationModule(
            final_writer_mode=self.final_writer_mode,
        )
        self.no_linkage_max_attempts = max(
            1, int(os.getenv("LESSON_PLAN_NO_LINKAGE_MAX_ATTEMPTS", "3"))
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
        grounding_mode: str = "manual_linkage",
        curated_objectives: list[JsonObject] | None = None,
    ) -> GeneratedLessonPlan:
        inputs = prepare_generation_inputs(
            session_context=session_context,
            curriculum_context=curriculum_context,
            reference_context=reference_context,
            requested_strategy=evidence_selection_strategy,
            default_strategy=self.default_evidence_selection_strategy,
            grounding_mode=grounding_mode,
            curated_objectives=curated_objectives,
        )

        lm_calls_before = self.status_logger.lm_call_count() if self.status_logger else None

        # No-linkage layer: single-call monolithic + refine (bake-off winner).
        if inputs.grounding_mode == "curriculum_only":
            return await self._generate_no_linkage(inputs=inputs, lm_calls_before=lm_calls_before)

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
        consistency_checks = self.semantic_validator.validate(
            session_id=inputs.session.session_id,
            lesson_plan_objectives=artifacts.lesson_plan_objectives,
            resolved_kcs=artifacts.resolved_kcs,
            step_evidence_by_objective=artifacts.step_evidence_plans,
            global_steps=normalized_draft.global_steps,
            textbook_records=inputs.textbook_records,
            curriculum_context=inputs.curriculum,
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

    async def _generate_no_linkage(
        self,
        *,
        inputs: PreparedGenerationInputs,
        lm_calls_before: int | None,
    ) -> GeneratedLessonPlan:
        """No-linkage (curriculum_only / cold-start) generation: single-call
        monolithic drafter + bounded refine. The FULL deterministic semantic check
        is fed back into each attempt (there is no held-out split to protect in
        production); the best attempt is kept. If violations remain after the
        bounded attempts, the plan is persisted best-effort with a needs_review
        flag so the expert evaluation stays unblocked, rather than hard-failing.
        """
        best_artifacts: WholeLessonArtifacts | None = None
        best_draft = None
        best_issues: list[str] | None = None
        prior_violations: list[str] | None = None
        attempts = 0
        for attempt in range(self.no_linkage_max_attempts):
            attempts = attempt + 1
            artifacts = await self._run_generation_stage(
                stage_name="lesson_plan_no_linkage",
                runner=self.no_linkage_program,
                strategy=inputs.evidence_selection_strategy,
                record_count=len(inputs.textbook_records),
                objective_count=len(inputs.curriculum_objectives),
                request=inputs,
                prior_violations=prior_violations,
            )
            normalized_draft = self.session_plan_assembler.normalize_draft(
                artifacts=artifacts,
                inputs=inputs,
            )
            issues = self.semantic_validator.collect_issues(
                lesson_plan_objectives=artifacts.lesson_plan_objectives,
                resolved_kcs=artifacts.resolved_kcs,
                step_evidence_by_objective=artifacts.step_evidence_plans,
                global_steps=normalized_draft.global_steps,
                textbook_records=inputs.textbook_records,
                curriculum_context=inputs.curriculum,
            )
            if best_issues is None or len(issues) < len(best_issues):
                best_artifacts, best_draft, best_issues = artifacts, normalized_draft, issues
            if not issues:
                break
            prior_violations = issues  # full violation set fed back into the next attempt

        if best_artifacts is None or best_draft is None:
            raise ValueError("no-linkage generation produced no candidate plan")

        session_plan_content = self.session_plan_assembler.build_content(
            session=inputs.session,
            inputs=inputs,
            artifacts=best_artifacts,
            draft=best_draft,
        )
        try:
            session_plan = self.session_plan_assembler.assemble(
                session=inputs.session,
                session_plan_content=session_plan_content,
            )
        except Exception as exc:
            self.logger.exception(
                "no-linkage session_plan assembly failed", extra={"model": self.model_name}
            )
            raise ValueError("session_plan assembly failed") from exc

        run_metadata = build_run_metadata(
            model_name=self.model_name,
            generated_at=datetime.now(timezone.utc).isoformat(),
            inputs=inputs,
            final_writer_mode=self.final_writer_mode,
            dspy_status_logging=self.status_logger is not None,
        )
        total_llm_calls = None
        if self.status_logger is not None:
            total_llm_calls = max(self.status_logger.lm_call_count() - (lm_calls_before or 0), 0)
        residual = list(best_issues or [])
        run_metadata["generation_metrics"] = {
            "grounding_mode": "curriculum_only",
            "generator": "monolithic_refine",
            "refine_attempts": attempts,
            "total_llm_calls": total_llm_calls,
            "objective_count": len(best_artifacts.lesson_plan_objectives),
            "assessment_item_count": len(best_artifacts.assessment_items),
        }
        run_metadata["needs_review"] = bool(residual)
        run_metadata["semantic_violations"] = residual
        try:
            run_metadata["diagnostic_log_path"] = self.diagnostic_writer.write(
                session=inputs.session,
                inputs=inputs,
                artifacts=best_artifacts,
                draft=best_draft,
                consistency_checks=residual,
                session_plan=session_plan,
            )
        except Exception as exc:  # noqa: BLE001 - diagnostics are best-effort
            self.logger.warning(
                "%s no-linkage diagnostic write failed session_id=%s error=%s",
                log_timestamp(),
                inputs.session.session_id,
                exc,
            )
            run_metadata["diagnostic_log_path"] = None

        return GeneratedLessonPlan(
            session_plan=session_plan,
            run_metadata=run_metadata,
        )
