from __future__ import annotations

import inspect
import json
import logging
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from time import perf_counter
from typing import Any

import dspy
from dspy.streaming import StatusMessageProvider
from dspy.utils.callback import BaseCallback

from app.domains.lesson_generator.dspy.modules.generator import LessonPlanGeneratorModule
from app.domains.lesson_generator.dspy.pipeline_support import (
    index_step_evidence_plans,
    read_model_object,
    select_textbook_records,
)
from app.domains.lesson_generator.generation_inputs import (
    PreparedGenerationInputs,
    build_run_metadata,
    compact_json_preview,
    format_prompt_context,
    prepare_generation_inputs,
)
from app.domains.lesson_generator.normalizers import (
    collect_grounded_image_assets,
    normalize_session_plan_payload,
    normalize_step_content,
)
from app.domains.lesson_generator.schemas.session_plan import (
    CandidateKC,
    CandidateKCPlan,
    LessonPlanObjective,
    SessionPlan,
    SessionPlanContent,
)
from app.domains.lesson_generator.textbook import derive_textbook_references


@dataclass
class LessonPlanGenerationResult:
    session_plan: dict[str, Any]
    run_metadata: dict[str, Any]


def _lesson_plan_textbook_content(record: dict[str, Any]) -> str:
    for key in ("content", "answer_text", "prompt_text", "retrieval_text"):
        value = str(record.get(key) or "").strip()
        if value:
            return value
    return ""


def _safe_markdown_text(value: Any) -> str:
    text = str(value or "").strip()
    if not text:
        return "-"
    return text.replace("```", "'''")


def _append_labeled_value(lines: list[str], label: str, value: Any) -> None:
    lines.extend([f"**{label}**  \n{_safe_markdown_text(value)}", ""])


def _append_json_block(lines: list[str], heading: str, value: Any) -> None:
    lines.extend(
        [
            f"### {heading}",
            "",
            "```json",
            _safe_markdown_text(json.dumps(value, indent=2, ensure_ascii=False, default=str)),
            "```",
            "",
        ]
    )


def _normalize_semantic_key(value: Any) -> str:
    return " ".join(str(value or "").strip().lower().split())


def _record_type_lookup(textbook_records: list[dict[str, Any]]) -> dict[str, str]:
    lookup: dict[str, str] = {}
    for record in textbook_records:
        record_id = str(record.get("record_id") or record.get("section_ref") or "").strip()
        if not record_id:
            continue
        lookup[record_id] = str(record.get("record_type") or "").strip()
    return lookup


def _collect_consistency_checks(
    *,
    lesson_plan_objectives: list[LessonPlanObjective],
    resolved_kcs: list[CandidateKC],
    step_evidence_by_objective: dict[str, Any],
    global_steps: dict[str, dict[str, Any]],
    textbook_records: list[dict[str, Any]],
    curriculum_context: dict[str, Any],
) -> list[str]:
    checks: list[str] = []
    record_types = _record_type_lookup(textbook_records)

    seen_focuses: set[tuple[str, str, str, str]] = set()
    objective_by_id = {
        lesson_objective.lesson_objective_id: lesson_objective
        for lesson_objective in lesson_plan_objectives
    }
    kc_by_objective_id = {
        lesson_objective.lesson_objective_id: resolved_kc
        for lesson_objective, resolved_kc in zip(
            lesson_plan_objectives,
            resolved_kcs,
            strict=True,
        )
    }

    for lesson_objective in lesson_plan_objectives:
        focus_key = (
            _normalize_semantic_key(lesson_objective.curriculum_objective_id),
            _normalize_semantic_key(lesson_objective.kc_focus),
            _normalize_semantic_key(lesson_objective.source_form),
            _normalize_semantic_key(lesson_objective.target_form),
        )
        if focus_key in seen_focuses:
            checks.append(
                "duplicate_kc_focus: lesson objectives repeat the same kc_focus/source-target "
                f"signature for {lesson_objective.lesson_objective_id}"
            )
        seen_focuses.add(focus_key)

    modeling_usage: dict[str, list[str]] = {}
    for lesson_objective in lesson_plan_objectives:
        evidence_plan = step_evidence_by_objective.get(lesson_objective.lesson_objective_id)
        if evidence_plan is None:
            checks.append(f"missing_evidence_plan: {lesson_objective.lesson_objective_id}")
            continue
        modeling_ids = list(getattr(evidence_plan, "modeling_record_ids", []) or [])
        kc = kc_by_objective_id.get(lesson_objective.lesson_objective_id)
        if kc is None:
            checks.append(f"missing_resolved_kc: {lesson_objective.lesson_objective_id}")
            continue
        support_ids = set(kc.supporting_record_ids)
        selected_ids = set(getattr(evidence_plan, "selected_record_ids", []) or [])
        outside_support_ids = sorted(selected_ids - support_ids)
        if outside_support_ids:
            checks.append(
                "mixed_direction_evidence: selected ids fall outside KC supporting_record_ids "
                f"for {lesson_objective.lesson_objective_id}: {outside_support_ids}"
            )
        for record_id in modeling_ids:
            modeling_usage.setdefault(record_id, []).append(lesson_objective.lesson_objective_id)

    for record_id, objective_ids in modeling_usage.items():
        if len(objective_ids) < 2:
            continue
        alternatives_exist = False
        for lesson_objective_id in objective_ids:
            kc = kc_by_objective_id[lesson_objective_id]
            alternative_ids = [
                support_id
                for support_id in kc.supporting_record_ids
                if support_id != record_id
                and record_types.get(support_id) in {"worked_example", "exercise_item"}
            ]
            if alternative_ids:
                alternatives_exist = True
                break
        if alternatives_exist:
            checks.append(
                "reused_modeling_record: modeling record reused across distinct KCs despite "
                f"available alternatives: {record_id} -> {objective_ids}"
            )

    evaluation_step = global_steps.get("evaluation_step") or {}
    evaluation_blocks = [
        block
        for block in evaluation_step.get("blocks") or []
        if isinstance(block, dict) and block.get("type") == "practice"
    ]
    covered_objectives = {
        str(block.get("lesson_objective_id") or "").strip()
        for block in evaluation_blocks
        if str(block.get("lesson_objective_id") or "").strip()
    }
    missing_coverage = sorted(set(objective_by_id) - covered_objectives)
    if missing_coverage:
        checks.append(
            "missing_evaluation_coverage: evaluation does not cover " + ", ".join(missing_coverage)
        )

    allowed_materials_text = " ".join(
        curriculum_context.get("instructional_materials") or []
    ).lower()
    evaluation_text = " ".join(
        str(part or "")
        for part in [
            evaluation_step.get("content"),
            *(evaluation_step.get("teacher_activities") or []),
            *(evaluation_step.get("student_activities") or []),
        ]
    ).lower()
    for disallowed_term in (
        "worksheet",
        "answer key",
        "attached",
        "response cards",
        "response card",
    ):
        if disallowed_term in evaluation_text and disallowed_term not in allowed_materials_text:
            checks.append(
                f"ungrounded_evaluation_material: evaluation mentions '{disallowed_term}'"
            )

    return checks


def _env_flag(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _env_int(name: str, default: int) -> int:
    value = os.getenv(name)
    if value is None:
        return default
    try:
        parsed = int(value)
    except ValueError:
        return default
    return parsed if parsed > 0 else default


def _dspy_signature_name(instance: Any) -> str:
    signature = getattr(instance, "signature", None)
    if signature is None:
        return instance.__class__.__name__
    return (
        getattr(signature, "__name__", None)
        or getattr(signature, "name", None)
        or instance.__class__.__name__
    )


def _log_timestamp() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


class LessonPlanStatusMessageProvider(StatusMessageProvider):
    def module_start_status_message(self, instance: Any, inputs: dict[str, Any]):
        class_name = instance.__class__.__name__
        signature_name = _dspy_signature_name(instance)
        if class_name == "RLM":
            return f"DSPy status: RLM {signature_name} started"
        if class_name == "Predict":
            return f"DSPy status: Predict {signature_name} started"
        return f"DSPy status: Module {class_name} started"

    def module_end_status_message(self, outputs: Any):
        return "DSPy status: module finished"

    def lm_start_status_message(self, instance: Any, inputs: dict[str, Any]):
        return "DSPy status: LM call started"

    def lm_end_status_message(self, outputs: Any):
        return "DSPy status: LM call finished"

    def tool_start_status_message(self, instance: Any, inputs: dict[str, Any]):
        return f"DSPy status: tool {getattr(instance, 'name', instance.__class__.__name__)} started"

    def tool_end_status_message(self, outputs: Any):
        return "DSPy status: tool finished"


class LessonPlanStatusLoggingCallback(BaseCallback):
    def __init__(
        self,
        *,
        logger: logging.Logger,
        provider: StatusMessageProvider | None = None,
    ) -> None:
        self.logger = logger
        self.provider = provider or LessonPlanStatusMessageProvider()
        self._module_calls: dict[str, tuple[str, float]] = {}
        self._lm_calls: dict[str, tuple[str, float]] = {}
        self._adapter_format_calls: dict[str, tuple[str, float]] = {}
        self._adapter_parse_calls: dict[str, tuple[str, float, bool]] = {}
        self._tool_calls: dict[str, tuple[str, float]] = {}

    def _safe_keys(self, payload: Any) -> str:
        if isinstance(payload, dict):
            return ",".join(sorted(str(key) for key in payload.keys())[:8])
        return "-"

    def _info(self, message: str, *args: Any) -> None:
        self.logger.info("%s " + message, _log_timestamp(), *args)

    def _warning(self, message: str, *args: Any) -> None:
        self.logger.warning("%s " + message, _log_timestamp(), *args)

    def on_module_start(self, call_id: str, instance: Any, inputs: dict[str, Any]):
        label = f"{instance.__class__.__name__}[{_dspy_signature_name(instance)}]"
        self._module_calls[call_id] = (label, perf_counter())
        if message := self.provider.module_start_status_message(instance, inputs):
            self._info("%s label=%s input_keys=%s", message, label, self._safe_keys(inputs))

    def on_module_end(
        self,
        call_id: str,
        outputs: Any | None,
        exception: Exception | None = None,
    ):
        label, started_at = self._module_calls.pop(call_id, ("Module", perf_counter()))
        elapsed_ms = round((perf_counter() - started_at) * 1000, 1)
        if exception is not None:
            self._warning(
                "DSPy status: %s failed elapsed_ms=%s error=%s",
                label,
                elapsed_ms,
                exception,
            )
            return
        if message := self.provider.module_end_status_message(outputs):
            self._info("%s label=%s elapsed_ms=%s", message, label, elapsed_ms)

    def on_lm_start(self, call_id: str, instance: Any, inputs: dict[str, Any]):
        label = str(getattr(instance, "model", None) or instance.__class__.__name__)
        self._lm_calls[call_id] = (label, perf_counter())
        if message := self.provider.lm_start_status_message(instance, inputs):
            self._info("%s model=%s input_keys=%s", message, label, self._safe_keys(inputs))

    def on_lm_end(
        self,
        call_id: str,
        outputs: dict[str, Any] | None,
        exception: Exception | None = None,
    ):
        label, started_at = self._lm_calls.pop(call_id, ("LM", perf_counter()))
        elapsed_ms = round((perf_counter() - started_at) * 1000, 1)
        if exception is not None:
            self._warning(
                "DSPy status: LM %s failed elapsed_ms=%s error=%s",
                label,
                elapsed_ms,
                exception,
            )
            return
        if message := self.provider.lm_end_status_message(outputs):
            self._info(
                "%s model=%s elapsed_ms=%s output_keys=%s",
                message,
                label,
                elapsed_ms,
                self._safe_keys(outputs),
            )

    def on_adapter_format_start(self, call_id: str, instance: Any, inputs: dict[str, Any]):
        label = instance.__class__.__name__
        self._adapter_format_calls[call_id] = (label, perf_counter())
        self._info(
            "DSPy status: adapter format started adapter=%s input_keys=%s",
            label,
            self._safe_keys(inputs),
        )

    def on_adapter_format_end(
        self,
        call_id: str,
        outputs: dict[str, Any] | None,
        exception: Exception | None = None,
    ):
        label, started_at = self._adapter_format_calls.pop(call_id, ("Adapter", perf_counter()))
        elapsed_ms = round((perf_counter() - started_at) * 1000, 1)
        if exception is not None:
            self._warning(
                "DSPy status: adapter format failed adapter=%s elapsed_ms=%s error=%s",
                label,
                elapsed_ms,
                exception,
            )
            return
        self._info(
            "DSPy status: adapter format finished adapter=%s elapsed_ms=%s output_keys=%s",
            label,
            elapsed_ms,
            self._safe_keys(outputs),
        )

    def on_adapter_parse_start(self, call_id: str, instance: Any, inputs: dict[str, Any]):
        label = instance.__class__.__name__
        fallback_enabled = bool(getattr(instance, "use_json_adapter_fallback", False))
        self._adapter_parse_calls[call_id] = (label, perf_counter(), fallback_enabled)
        self._info(
            "DSPy status: adapter parse started adapter=%s input_keys=%s",
            label,
            self._safe_keys(inputs),
        )

    def on_adapter_parse_end(
        self,
        call_id: str,
        outputs: dict[str, Any] | None,
        exception: Exception | None = None,
    ):
        label, started_at, fallback_enabled = self._adapter_parse_calls.pop(
            call_id,
            ("Adapter", perf_counter(), False),
        )
        elapsed_ms = round((perf_counter() - started_at) * 1000, 1)
        if exception is not None:
            if label == "ChatAdapter" and fallback_enabled:
                self._info(
                    "DSPy status: adapter parse fallback adapter=%s "
                    "elapsed_ms=%s error=%s fallback=JSONAdapter",
                    label,
                    elapsed_ms,
                    exception,
                )
                return
            self._warning(
                "DSPy status: adapter parse failed adapter=%s elapsed_ms=%s error=%s",
                label,
                elapsed_ms,
                exception,
            )
            return
        self._info(
            "DSPy status: adapter parse finished adapter=%s elapsed_ms=%s output_keys=%s",
            label,
            elapsed_ms,
            self._safe_keys(outputs),
        )

    def on_tool_start(self, call_id: str, instance: Any, inputs: dict[str, Any]):
        label = getattr(instance, "name", instance.__class__.__name__)
        self._tool_calls[call_id] = (label, perf_counter())
        if message := self.provider.tool_start_status_message(instance, inputs):
            self._info("%s label=%s input_keys=%s", message, label, self._safe_keys(inputs))

    def on_tool_end(
        self,
        call_id: str,
        outputs: dict[str, Any] | None,
        exception: Exception | None = None,
    ):
        label, started_at = self._tool_calls.pop(call_id, ("Tool", perf_counter()))
        elapsed_ms = round((perf_counter() - started_at) * 1000, 1)
        if exception is not None:
            self._warning(
                "DSPy status: tool failed label=%s elapsed_ms=%s error=%s",
                label,
                elapsed_ms,
                exception,
            )
            return
        if message := self.provider.tool_end_status_message(outputs):
            self._info(
                "%s label=%s elapsed_ms=%s output_keys=%s",
                message,
                label,
                elapsed_ms,
                self._safe_keys(outputs),
            )


class LessonPlanGenerator:
    def __init__(self, *, final_writer_mode: str | None = None) -> None:
        self.logger = logging.getLogger(__name__)
        self.model_name = os.getenv("DSPY_MODEL", "openrouter/openai/gpt-oss-120b")
        self.lm = getattr(dspy.settings, "lm", None)
        self.enable_dspy_status_logging = _env_flag("LESSON_PLAN_DSPY_STATUS", default=True)
        self.rlm_verbose = _env_flag("LESSON_PLAN_RLM_VERBOSE", default=True)
        self.rlm_max_iterations = _env_int("LESSON_PLAN_RLM_MAX_ITERATIONS", default=20)
        self.rlm_max_llm_calls = _env_int("LESSON_PLAN_RLM_MAX_LLM_CALLS", default=50)
        self.final_writer_mode = (
            final_writer_mode or os.getenv("LESSON_PLAN_FINAL_WRITER_MODE", "chain_of_thought")
        ).strip() or "chain_of_thought"
        self.rlm_sub_model = None
        self.rlm_sub_lm = None
        self.status_callback = next(
            (
                callback
                for callback in getattr(dspy.settings, "callbacks", []) or []
                if isinstance(callback, LessonPlanStatusLoggingCallback)
            ),
            None,
        )

        self.lesson_plan_module = LessonPlanGeneratorModule(
            rlm_max_iterations=self.rlm_max_iterations,
            rlm_max_llm_calls=self.rlm_max_llm_calls,
            rlm_verbose=self.rlm_verbose,
            rlm_sub_lm=self.rlm_sub_lm,
            final_writer_mode=self.final_writer_mode,
        )
        self.evidence_selection_strategy = (
            os.getenv("LESSON_PLAN_EVIDENCE_STRATEGY", "global_rlm").strip() or "global_rlm"
        )

    async def _run_generation_stage(
        self,
        *,
        stage_name: str,
        runner,
        strategy: str,
        record_count: int,
        objective_count: int | None = None,
        lesson_objective_id: str | None = None,
        **kwargs: Any,
    ) -> Any:
        started_at = perf_counter()
        self.logger.info(
            "%s Lesson-plan RLM stage start: stage=%s strategy=%s "
            "records=%s objectives=%s lesson_objective_id=%s",
            _log_timestamp(),
            stage_name,
            strategy,
            record_count,
            objective_count if objective_count is not None else "-",
            lesson_objective_id or "-",
        )
        result = runner(**kwargs)
        if inspect.isawaitable(result):
            result = await result
        elapsed_ms = round((perf_counter() - started_at) * 1000, 1)
        trajectory = getattr(result, "trajectory", None)
        trajectory_steps = len(trajectory) if isinstance(trajectory, list) else None
        final_reasoning = getattr(result, "final_reasoning", None)
        self.logger.info(
            "%s Lesson-plan RLM stage done: stage=%s strategy=%s "
            "elapsed_ms=%s trajectory_steps=%s final_reasoning=%s",
            _log_timestamp(),
            stage_name,
            strategy,
            elapsed_ms,
            trajectory_steps if trajectory_steps is not None else "-",
            str(final_reasoning or "-")[:200],
        )
        if trajectory_steps is not None and trajectory_steps >= self.rlm_max_iterations:
            self.logger.warning(
                "%s Lesson-plan RLM stage hit max iterations: stage=%s "
                "strategy=%s elapsed_ms=%s max_iterations=%s lesson_objective_id=%s",
                _log_timestamp(),
                stage_name,
                strategy,
                elapsed_ms,
                self.rlm_max_iterations,
                lesson_objective_id or "-",
            )
        return result

    def _normalize_core_steps(
        self,
        *,
        raw_core_steps: list[Any],
        step_evidence_by_objective: dict[str, Any],
        textbook_records: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        normalized_steps: list[dict[str, Any]] = []
        for raw_core_step in raw_core_steps:
            core_step = read_model_object(raw_core_step, label="core_step")
            lesson_objective_id = str(core_step.get("lesson_objective_id") or "").strip()
            evidence_plan = step_evidence_by_objective.get(lesson_objective_id)
            if evidence_plan is None:
                raise ValueError(
                    f"missing step evidence plan for lesson objective: {lesson_objective_id or '-'}"
                )
            evidence_bundle = select_textbook_records(
                evidence_plan.selected_record_ids,
                textbook_records,
            )
            normalized_steps.append(
                normalize_step_content(
                    core_step,
                    grounded_images=collect_grounded_image_assets(evidence_bundle),
                )
            )
        return normalized_steps

    def _normalize_global_steps(self, raw_global_steps: Any) -> dict[str, dict[str, Any]]:
        global_steps = read_model_object(raw_global_steps, label="global_steps")
        return {
            key: normalize_step_content(value, grounded_images=[])
            for key, value in global_steps.items()
            if isinstance(value, dict)
        }

    def _build_session_plan_content(
        self,
        *,
        session_context: dict[str, Any],
        inputs: PreparedGenerationInputs,
        kc_plan: CandidateKCPlan,
        lesson_plan_objectives: list[LessonPlanObjective],
        evidence_summaries: list[dict[str, Any]],
        core_steps: list[dict[str, Any]],
        global_steps: dict[str, dict[str, Any]],
    ) -> dict[str, Any]:
        return {
            "curriculum_objectives": inputs.curriculum_objectives,
            "lesson_plan_objectives": [item.model_dump() for item in lesson_plan_objectives],
            "misconceptions": kc_plan.misconceptions,
            "steps": [
                global_steps["intro_step"],
                *core_steps,
                global_steps["evaluation_step"],
            ],
            "assessments": [],
            "theme": kc_plan.theme or session_context.get("theme"),
            "entry_behaviour": kc_plan.entry_behaviour
            or inputs.curriculum_context.get("entry_behaviour")
            or [],
            "instructional_materials": kc_plan.instructional_materials
            or inputs.curriculum_context.get("instructional_materials")
            or [],
            "references": derive_textbook_references(
                evidence_summaries,
                inputs.textbook_records,
            ),
        }

    def _assemble_session_plan(
        self,
        *,
        session_context: dict[str, Any],
        session_plan_content: dict[str, Any],
    ) -> dict[str, Any]:
        validated_content = SessionPlanContent.model_validate(session_plan_content)
        normalized_content = normalize_session_plan_payload(validated_content.model_dump())
        return SessionPlan(
            plan_id=f"LP-{session_context['session_id']}",
            session_id=session_context["session_id"],
            subject=session_context["subject"],
            track=session_context["track"],
            grade=session_context["grade"],
            term=session_context["term"],
            week=session_context["week"],
            topic=session_context["topic"],
            subtopic=session_context["subtopic"],
            curriculum_objectives=normalized_content["curriculum_objectives"],
            lesson_plan_objectives=normalized_content["lesson_plan_objectives"],
            misconceptions=normalized_content.get("misconceptions") or [],
            steps=normalized_content["steps"],
            assessments=normalized_content.get("assessments") or [],
            theme=normalized_content.get("theme"),
            entry_behaviour=normalized_content.get("entry_behaviour") or [],
            instructional_materials=normalized_content.get("instructional_materials") or [],
            references=normalized_content.get("references") or [],
        ).model_dump()

    def _diagnostic_output_dir(self) -> Path:
        configured_path = (os.getenv("LESSON_PLAN_DIAGNOSTICS_DIR") or "").strip()
        if configured_path:
            return Path(configured_path).expanduser()
        return Path(__file__).resolve().parents[4] / ".diagnostics" / "lesson-plans"

    def _build_diagnostic_markdown(
        self,
        *,
        session_context: dict[str, Any],
        inputs: PreparedGenerationInputs,
        kc_plan: CandidateKCPlan,
        resolved_kcs: list[CandidateKC],
        lesson_plan_objectives: list[LessonPlanObjective],
        core_step_blueprints: list[dict[str, Any]],
        step_evidence_by_objective: dict[str, Any],
        evidence_summaries: list[dict[str, Any]],
        core_steps: list[dict[str, Any]],
        global_steps: dict[str, dict[str, Any]],
        consistency_checks: list[str],
        session_plan: dict[str, Any],
    ) -> str:
        record_map = {
            str(record.get("record_id") or record.get("section_ref") or "").strip(): record
            for record in inputs.textbook_records
            if str(record.get("record_id") or record.get("section_ref") or "").strip()
        }
        lines = [
            "# Lesson Plan Diagnostic",
            "",
            "## Original Input",
            "",
        ]
        _append_labeled_value(lines, "Session ID", session_context.get("session_id"))
        _append_labeled_value(lines, "Subject", session_context.get("subject"))
        _append_labeled_value(lines, "Track", session_context.get("track"))
        _append_labeled_value(lines, "Grade", session_context.get("grade"))
        _append_labeled_value(lines, "Term", session_context.get("term"))
        _append_labeled_value(lines, "Week", session_context.get("week"))
        _append_labeled_value(lines, "Theme", session_context.get("theme"))
        _append_labeled_value(lines, "Topic", session_context.get("topic"))
        _append_labeled_value(
            lines,
            "Subtopic / Lesson Unit",
            session_context.get("subtopic"),
        )
        _append_labeled_value(
            lines,
            "Duration Minutes",
            session_context.get("duration_minutes"),
        )
        lines.extend(["## Original Curriculum Context", ""])
        _append_labeled_value(
            lines,
            "Teacher Activities",
            "; ".join(inputs.curriculum_context.get("teacher_activities") or []),
        )
        _append_labeled_value(
            lines,
            "Student Activities",
            "; ".join(inputs.curriculum_context.get("student_activities") or []),
        )
        _append_labeled_value(
            lines,
            "Instructional Materials",
            "; ".join(inputs.curriculum_context.get("instructional_materials") or []),
        )
        _append_labeled_value(
            lines,
            "Entry Behaviour",
            "; ".join(inputs.curriculum_context.get("entry_behaviour") or []),
        )
        _append_labeled_value(
            lines,
            "Evaluation Guide",
            "; ".join(inputs.curriculum_context.get("evaluation_guide") or []),
        )
        _append_json_block(lines, "Curriculum Context JSON", inputs.curriculum_context)
        lines.extend(
            [
                "## Original Curriculum Objectives",
                "",
            ]
        )

        for objective in inputs.curriculum_objectives:
            objective_text = objective.get("objective_text")
            objective_order = objective.get("objective_order")
            lines.extend(
                [
                    f"### {objective.get('curriculum_objective_id') or '-'}",
                    "",
                ]
            )
            _append_labeled_value(lines, "Objective Text", objective_text)
            _append_labeled_value(lines, "Objective Order", objective_order)

        _append_json_block(lines, "Record Catalog", inputs.record_catalog)
        _append_json_block(lines, "KC Derivation Manifest", inputs.kc_derivation_manifest)
        lines.extend(["## Original Subtopic Textbook Content", ""])
        for record in inputs.textbook_records:
            record_id = (
                str(record.get("record_id") or record.get("section_ref") or "").strip() or "-"
            )
            lines.extend(
                [
                    f"### {record_id}",
                    "",
                ]
            )
            _append_labeled_value(lines, "Title", record.get("title"))
            _append_labeled_value(lines, "Record Type", record.get("record_type"))
            _append_labeled_value(lines, "Section Ref", record.get("section_ref"))
            _append_labeled_value(lines, "Source HTML Path", record.get("source_html_path"))
            _append_labeled_value(lines, "Source Anchor ID", record.get("source_anchor_id"))
            lines.extend(
                [
                    "**Content**",
                    "",
                    "```text",
                    _safe_markdown_text(_lesson_plan_textbook_content(record)),
                    "```",
                    "",
                ]
            )

        lines.extend(["## Intermediate Data", ""])
        _append_json_block(lines, "Candidate KC Plan JSON", kc_plan.model_dump())
        lines.extend(["## New Lesson Objectives", ""])
        for lesson_objective in lesson_plan_objectives:
            lines.extend(
                [
                    f"### {lesson_objective.lesson_objective_id}",
                    "",
                ]
            )
            _append_labeled_value(lines, "Objective Text", lesson_objective.objective_text)
            _append_labeled_value(lines, "KC Type", lesson_objective.kc_type)
            _append_labeled_value(lines, "KC Focus", lesson_objective.kc_focus)
            _append_labeled_value(lines, "Source Form", lesson_objective.source_form)
            _append_labeled_value(lines, "Target Form", lesson_objective.target_form)
            _append_labeled_value(
                lines,
                "Curriculum Objective ID",
                lesson_objective.curriculum_objective_id,
            )
            _append_labeled_value(
                lines,
                "Curriculum Objective Text",
                lesson_objective.curriculum_objective_text,
            )

        lines.extend(["## New Knowledge Components", ""])
        for candidate_kc in resolved_kcs:
            lines.extend(
                [
                    f"### {candidate_kc.kc_id}",
                    "",
                    "**Supporting Records**",
                    "",
                ]
            )
            _append_labeled_value(lines, "Objective Text", candidate_kc.objective_text)
            _append_labeled_value(lines, "KC Type", candidate_kc.kc_type)
            _append_labeled_value(lines, "KC Focus", candidate_kc.kc_focus)
            _append_labeled_value(lines, "Source Form", candidate_kc.source_form)
            _append_labeled_value(lines, "Target Form", candidate_kc.target_form)
            _append_labeled_value(
                lines,
                "Curriculum Objective ID",
                candidate_kc.curriculum_objective_id,
            )
            _append_labeled_value(lines, "Ordering Notes", candidate_kc.ordering_notes)
            for record_id in candidate_kc.supporting_record_ids:
                record = record_map.get(record_id, {})
                lines.extend(
                    [
                        f"#### {record_id}",
                        "",
                    ]
                )
                _append_labeled_value(lines, "Title", record.get("title"))
                _append_labeled_value(lines, "Record Type", record.get("record_type"))
                _append_labeled_value(lines, "Section Ref", record.get("section_ref"))
                lines.extend(
                    [
                        "**Content**",
                        "",
                        "```text",
                        _safe_markdown_text(_lesson_plan_textbook_content(record)),
                        "```",
                        "",
                    ]
                )

        _append_json_block(lines, "Core Step Blueprints", core_step_blueprints)
        lines.extend(["## Step Evidence Plans", ""])
        for lesson_objective_id, evidence_plan in step_evidence_by_objective.items():
            evidence_payload = (
                evidence_plan.model_dump()
                if hasattr(evidence_plan, "model_dump")
                else dict(evidence_plan)
            )
            lines.extend([f"### {lesson_objective_id}", ""])
            _append_labeled_value(
                lines,
                "Selected Record IDs",
                ", ".join(evidence_payload.get("selected_record_ids") or []),
            )
            _append_labeled_value(
                lines,
                "Concept Record IDs",
                ", ".join(evidence_payload.get("concept_record_ids") or []),
            )
            _append_labeled_value(
                lines,
                "Modeling Record IDs",
                ", ".join(evidence_payload.get("modeling_record_ids") or []),
            )
            _append_labeled_value(
                lines,
                "Practice Record IDs",
                ", ".join(evidence_payload.get("practice_record_ids") or []),
            )
            _append_labeled_value(
                lines,
                "Visual Record IDs",
                ", ".join(evidence_payload.get("visual_record_ids") or []),
            )
            lines.extend(["**Evidence Records**", ""])
            for record_id in evidence_payload.get("selected_record_ids") or []:
                record = record_map.get(record_id, {})
                lines.extend([f"#### {record_id}", ""])
                _append_labeled_value(lines, "Title", record.get("title"))
                _append_labeled_value(lines, "Record Type", record.get("record_type"))
                _append_labeled_value(lines, "Section Ref", record.get("section_ref"))
                lines.extend(
                    [
                        "**Content**",
                        "",
                        "```text",
                        _safe_markdown_text(_lesson_plan_textbook_content(record)),
                        "```",
                        "",
                    ]
                )

        _append_json_block(lines, "Evidence Summaries", evidence_summaries)
        _append_json_block(lines, "Draft Core Steps", core_steps)
        _append_json_block(lines, "Draft Global Steps", global_steps)
        lines.extend(["## Consistency Checks", ""])
        if consistency_checks:
            for check in consistency_checks:
                lines.extend([f"- {check}"])
            lines.append("")
        else:
            lines.extend(["- none", ""])
        lines.extend(["## Final Output", ""])
        _append_json_block(lines, "Final Session Plan JSON", session_plan)
        lines.extend(["## Final Session Plan Steps", ""])
        for step in session_plan.get("steps") or []:
            if not isinstance(step, dict):
                continue
            lines.extend(
                [
                    f"### {step.get('step_id') or '-'}",
                    "",
                    "**Blocks**",
                    "",
                ]
            )
            _append_labeled_value(lines, "Step Kind", step.get("step_kind"))
            _append_labeled_value(
                lines,
                "Instructional Type",
                step.get("instructional_type"),
            )
            _append_labeled_value(lines, "KC Type", step.get("kc_type"))
            _append_labeled_value(
                lines,
                "Lesson Objective ID",
                step.get("lesson_objective_id"),
            )
            _append_labeled_value(lines, "Title", step.get("title"))
            _append_labeled_value(lines, "Content", step.get("content"))
            _append_labeled_value(
                lines,
                "Teacher Activities",
                "; ".join(step.get("teacher_activities") or []),
            )
            _append_labeled_value(
                lines,
                "Student Activities",
                "; ".join(step.get("student_activities") or []),
            )
            for block in step.get("blocks") or []:
                if not isinstance(block, dict):
                    continue
                lines.extend(
                    [
                        f"#### {block.get('id') or '-'}",
                        "",
                        f"**Type**  \n{_safe_markdown_text(block.get('type'))}",
                        "",
                    ]
                )
                if block.get("type") == "explanation":
                    lines.extend(
                        [
                            "```text",
                            _safe_markdown_text(block.get("content")),
                            "```",
                            "",
                        ]
                    )
                elif block.get("type") == "worked_example":
                    lines.extend(
                        [
                            f"**Problem**  \n{_safe_markdown_text(block.get('problem'))}",
                            "",
                        ]
                    )
                    for index, worked_step in enumerate(block.get("steps") or [], start=1):
                        if not isinstance(worked_step, dict):
                            continue
                        lines.extend(
                            [
                                f"**Worked Step {index}**  "
                                f"\n{_safe_markdown_text(worked_step.get('content'))}",
                                "",
                            ]
                        )
                    lines.extend(
                        [
                            f"**Final Answer**  \n{_safe_markdown_text(block.get('final_answer'))}",
                            "",
                        ]
                    )
                elif block.get("type") == "practice":
                    lines.extend(
                        [
                            f"**Question**  \n{_safe_markdown_text(block.get('question'))}",
                            "",
                            f"**Answer**  \n{_safe_markdown_text(block.get('answer'))}",
                            "",
                            f"**Lesson Objective ID**  "
                            f"\n{_safe_markdown_text(block.get('lesson_objective_id'))}",
                            "",
                            f"**Hints**  "
                            f"\n{_safe_markdown_text('; '.join(block.get('hints') or []))}",
                            "",
                        ]
                    )
                elif block.get("type") == "visual":
                    lines.extend(
                        [
                            f"**Variant**  \n{_safe_markdown_text(block.get('variant'))}",
                            "",
                            f"**Caption**  \n{_safe_markdown_text(block.get('caption'))}",
                            "",
                            f"**Source Record ID**  "
                            f"\n{_safe_markdown_text(block.get('source_record_id'))}",
                            "",
                            f"**URL**  \n{_safe_markdown_text(block.get('url'))}",
                            "",
                        ]
                    )

        return "\n".join(lines).strip() + "\n"

    def _write_diagnostic_markdown(
        self,
        *,
        session_context: dict[str, Any],
        inputs: PreparedGenerationInputs,
        kc_plan: CandidateKCPlan,
        resolved_kcs: list[CandidateKC],
        lesson_plan_objectives: list[LessonPlanObjective],
        core_step_blueprints: list[dict[str, Any]],
        step_evidence_by_objective: dict[str, Any],
        evidence_summaries: list[dict[str, Any]],
        core_steps: list[dict[str, Any]],
        global_steps: dict[str, dict[str, Any]],
        consistency_checks: list[str],
        session_plan: dict[str, Any],
    ) -> str:
        output_dir = self._diagnostic_output_dir()
        output_dir.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        filename = f"{session_context['session_id']}-{timestamp}.md"
        output_path = output_dir / filename
        output_path.write_text(
            self._build_diagnostic_markdown(
                session_context=session_context,
                inputs=inputs,
                kc_plan=kc_plan,
                resolved_kcs=resolved_kcs,
                lesson_plan_objectives=lesson_plan_objectives,
                core_step_blueprints=core_step_blueprints,
                step_evidence_by_objective=step_evidence_by_objective,
                evidence_summaries=evidence_summaries,
                core_steps=core_steps,
                global_steps=global_steps,
                consistency_checks=consistency_checks,
                session_plan=session_plan,
            ),
            encoding="utf-8",
        )
        return str(output_path)

    async def generate(
        self,
        session_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        reference_context: list[dict[str, Any]],
        evidence_selection_strategy: str | None = None,
    ) -> LessonPlanGenerationResult:
        inputs = prepare_generation_inputs(
            session_context=session_context,
            curriculum_context=curriculum_context,
            reference_context=reference_context,
            requested_strategy=evidence_selection_strategy,
            default_strategy=self.evidence_selection_strategy,
        )

        module_result = await self._run_generation_stage(
            stage_name="lesson_plan_generation",
            runner=self.lesson_plan_module,
            strategy=inputs.evidence_selection_strategy,
            record_count=len(inputs.textbook_records),
            objective_count=len(inputs.curriculum_objectives),
            scope_context=format_prompt_context("scope", inputs.scope_context),
            curriculum_context=format_prompt_context("curriculum", inputs.curriculum_context),
            kc_derivation_manifest=format_prompt_context(
                "kc_derivation_manifest",
                inputs.kc_derivation_manifest,
            ),
            subtopic_corpus=format_prompt_context("textbook_records", inputs.subtopic_corpus),
            record_catalog=format_prompt_context("record_catalog", inputs.record_catalog),
            curriculum_objectives=inputs.curriculum_objectives,
            textbook_records=inputs.textbook_records,
            evidence_selection_strategy=inputs.evidence_selection_strategy,
        )

        try:
            kc_plan = CandidateKCPlan.model_validate(
                read_model_object(module_result.kc_plan, label="kc_plan")
            )
        except Exception as exc:
            self.logger.exception(
                "kc plan validation failed",
                extra={
                    "model": self.model_name,
                    "kc_plan_payload": compact_json_preview(
                        getattr(module_result, "kc_plan", None)
                    ),
                },
            )
            raise ValueError("kc plan validation failed") from exc

        lesson_plan_objectives = [
            LessonPlanObjective.model_validate(item)
            for item in module_result.lesson_plan_objectives
        ]
        resolved_kcs = [
            CandidateKC.model_validate(item)
            for item in getattr(module_result, "resolved_kcs", []) or []
        ]
        if not resolved_kcs:
            resolved_kcs = list(kc_plan.candidate_kcs)
        step_evidence_by_objective = index_step_evidence_plans(
            module_result.step_evidence_plans,
            label="step_evidence_plans",
        )
        evidence_summaries = list(module_result.evidence_summaries or [])

        core_steps = self._normalize_core_steps(
            raw_core_steps=module_result.core_steps,
            step_evidence_by_objective=step_evidence_by_objective,
            textbook_records=inputs.textbook_records,
        )
        global_steps = self._normalize_global_steps(module_result.global_steps)
        consistency_checks = _collect_consistency_checks(
            lesson_plan_objectives=lesson_plan_objectives,
            resolved_kcs=resolved_kcs,
            step_evidence_by_objective=step_evidence_by_objective,
            global_steps=global_steps,
            textbook_records=inputs.textbook_records,
            curriculum_context=inputs.curriculum_context,
        )
        if consistency_checks:
            self.logger.warning(
                "%s lesson-plan semantic validation failed session_id=%s checks=%s",
                _log_timestamp(),
                session_context.get("session_id", "-"),
                consistency_checks,
            )
            raise ValueError(
                "lesson_plan semantic validation failed: " + "; ".join(consistency_checks)
            )

        session_plan_content = self._build_session_plan_content(
            session_context=session_context,
            inputs=inputs,
            kc_plan=kc_plan,
            lesson_plan_objectives=lesson_plan_objectives,
            evidence_summaries=evidence_summaries,
            core_steps=core_steps,
            global_steps=global_steps,
        )

        try:
            session_plan = self._assemble_session_plan(
                session_context=session_context,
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
            dspy_status_logging=self.enable_dspy_status_logging,
            rlm_verbose=self.rlm_verbose,
            rlm_max_iterations=self.rlm_max_iterations,
            rlm_max_llm_calls=self.rlm_max_llm_calls,
            rlm_sub_model=self.rlm_sub_model,
        )
        try:
            run_metadata["diagnostic_log_path"] = self._write_diagnostic_markdown(
                session_context=session_context,
                inputs=inputs,
                kc_plan=kc_plan,
                resolved_kcs=resolved_kcs,
                lesson_plan_objectives=lesson_plan_objectives,
                core_step_blueprints=list(module_result.core_step_blueprints or []),
                step_evidence_by_objective=step_evidence_by_objective,
                evidence_summaries=evidence_summaries,
                core_steps=core_steps,
                global_steps=global_steps,
                consistency_checks=consistency_checks,
                session_plan=session_plan,
            )
        except Exception as exc:
            self.logger.warning(
                "%s lesson-plan diagnostic log write failed session_id=%s error=%s",
                _log_timestamp(),
                session_context.get("session_id", "-"),
                exc,
            )
            run_metadata["diagnostic_log_path"] = None

        return LessonPlanGenerationResult(
            session_plan=session_plan,
            run_metadata=run_metadata,
        )
