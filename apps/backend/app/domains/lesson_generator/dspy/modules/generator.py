from __future__ import annotations

from typing import Any

import dspy

from app.domains.lesson_generator.dspy.pipeline_support import (
    LessonStructure,
    build_lesson_structure_from_kcs,
    build_lesson_structure_from_payload,
    build_rlm_runtime_options,
    build_rlm_tools,
    build_supported_evidence_plan,
    compress_knowledge_components,
    context_payload,
    ensure_candidate_kcs_match_inputs,
    ensure_evidence_matches_objective,
    index_step_evidence_plans,
    normalize_candidate_kcs_for_support,
    read_validated_model,
    render_prompt_value,
    select_textbook_records,
    summarize_evidence_bundle,
)
from app.domains.lesson_generator.dspy.rlm import LessonPlanRLM
from app.domains.lesson_generator.dspy.signatures.generate_plan import (
    GenerateCoreStepSignature,
    GenerateGlobalStepsSignature,
    ReadSubtopicWithRLMSignature,
    SelectAllStepEvidenceSignature,
    SelectStepEvidenceSignature,
)
from app.domains.lesson_generator.schemas.session_plan import (
    CandidateKC,
    CandidateKCPlan,
    GlobalStepSet,
    PlannerPlanStep,
    StepEvidencePlan,
)

FINAL_WRITER_MODES = {"predict", "chain_of_thought"}


def _build_final_writer(signature: type[dspy.Signature], *, mode: str) -> dspy.Module:
    """Return the configured DSPy writer for final lesson drafting."""
    normalized_mode = str(mode or "").strip().lower()
    if normalized_mode == "predict":
        return dspy.Predict(signature)
    if normalized_mode == "chain_of_thought":
        return dspy.ChainOfThought(signature)
    raise ValueError(f"unsupported lesson plan final writer mode: {mode}")


class KCPlanningModule(dspy.Module):
    """Turn scoped curriculum and textbook context into KC-sized lesson structure."""

    def __init__(
        self,
        *,
        rlm_max_iterations: int,
        rlm_max_llm_calls: int,
        rlm_verbose: bool,
        rlm_sub_lm: Any | None = None,
    ) -> None:
        super().__init__()
        self.reader = LessonPlanRLM(
            ReadSubtopicWithRLMSignature,
            **build_rlm_runtime_options(
                rlm_max_iterations=rlm_max_iterations,
                rlm_max_llm_calls=rlm_max_llm_calls,
                rlm_verbose=rlm_verbose,
                rlm_tools=build_rlm_tools(),
                rlm_sub_lm=rlm_sub_lm,
            ),
        )

    def forward(
        self,
        *,
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        kc_derivation_manifest: dict[str, Any],
        subtopic_corpus: dict[str, Any],
        record_catalog: dict[str, Any],
        curriculum_objectives: list[dict[str, Any]],
    ) -> dspy.Prediction:
        """Read candidate KCs and compress them into final lesson objectives and blueprints."""
        candidate_kc_plan = self._read_candidate_kc_plan(
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            kc_derivation_manifest=kc_derivation_manifest,
            subtopic_corpus=subtopic_corpus,
            record_catalog=record_catalog,
        )
        ensure_candidate_kcs_match_inputs(
            candidate_kc_plan,
            curriculum_objectives=curriculum_objectives,
            record_catalog=record_catalog,
        )
        textbook_records = context_payload(subtopic_corpus)
        if not isinstance(textbook_records, list):
            textbook_records = []
        normalized_candidate_kcs = normalize_candidate_kcs_for_support(
            candidate_kc_plan.candidate_kcs,
            textbook_records=textbook_records,
        )
        candidate_kc_plan = candidate_kc_plan.model_copy(
            update={"candidate_kcs": normalized_candidate_kcs}
        )
        lesson_structure, resolved_kcs = self._build_lesson_structure(
            candidate_kc_plan,
            curriculum_objectives=curriculum_objectives,
        )
        return dspy.Prediction(
            kc_plan=candidate_kc_plan.model_dump(),
            resolved_kcs=[item.model_dump() for item in resolved_kcs],
            lesson_plan_objectives=[item.model_dump() for item in lesson_structure.objectives],
            core_step_blueprints=[item.model_dump() for item in lesson_structure.blueprints],
        )

    def _read_candidate_kc_plan(self, **reader_inputs: Any) -> CandidateKCPlan:
        """Run the KC-discovery RLM and validate the returned planning payload."""
        reader_result = self.reader(**reader_inputs)
        return read_validated_model(
            reader_result.kc_plan,
            label="kc_plan",
            model_type=CandidateKCPlan,
        )

    def _build_lesson_structure(
        self,
        candidate_kc_plan: CandidateKCPlan,
        *,
        curriculum_objectives: list[dict[str, Any]],
    ) -> tuple[LessonStructure, list[CandidateKC]]:
        """Compress candidate KCs and derive the final objective and blueprint set."""
        compressed_kcs = compress_knowledge_components(
            candidate_kc_plan.candidate_kcs,
            max_kcs=4,
        )
        return (
            build_lesson_structure_from_kcs(
                compressed_kcs,
                curriculum_objectives=curriculum_objectives,
            ),
            compressed_kcs,
        )


class LessonDraftingModuleBase(dspy.Module):
    """Shared prepare/call/assemble flow for lesson drafting modules."""

    def __init__(self, *, final_writer_mode: str) -> None:
        super().__init__()
        self.final_writer_mode = str(final_writer_mode or "").strip().lower()
        self.core_step_writer = _build_final_writer(
            GenerateCoreStepSignature,
            mode=self.final_writer_mode,
        )
        self.global_step_writer = _build_final_writer(
            GenerateGlobalStepsSignature,
            mode=self.final_writer_mode,
        )

    def _prepare_core_step_inputs(
        self,
        *,
        lesson_structure: LessonStructure,
        lesson_objective_id: str,
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        evidence_plan: StepEvidencePlan,
        evidence_bundle: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Flatten one grounded step-drafting request into signature inputs."""
        lesson_objective = lesson_structure.objectives_by_id[lesson_objective_id]
        blueprint = next(
            item
            for item in lesson_structure.blueprints
            if item.lesson_objective_id == lesson_objective_id
        )
        knowledge_component = lesson_structure.kcs_by_objective_id[lesson_objective_id]
        return {
            "scope_context": render_prompt_value(scope_context),
            "curriculum_context": render_prompt_value(curriculum_context),
            "lesson_objective": render_prompt_value(lesson_objective.model_dump()),
            "knowledge_component": render_prompt_value(knowledge_component.model_dump()),
            "step_blueprint": render_prompt_value(blueprint.model_dump()),
            "step_evidence_plan": render_prompt_value(evidence_plan.model_dump()),
            "evidence_bundle": render_prompt_value({"evidence": evidence_bundle}),
        }

    def _prepare_global_step_inputs(
        self,
        *,
        lesson_structure: LessonStructure,
        core_steps: list[dict[str, Any]],
        evidence_summaries: list[dict[str, Any]],
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
    ) -> dict[str, Any]:
        """Flatten lesson-wide drafting context into signature inputs."""
        return {
            "scope_context": render_prompt_value(scope_context),
            "curriculum_context": render_prompt_value(curriculum_context),
            "lesson_objectives": render_prompt_value(
                [item.model_dump() for item in lesson_structure.objectives]
            ),
            "core_steps": render_prompt_value({"core_steps": core_steps}),
            "evidence_summaries": render_prompt_value({"evidence_summaries": evidence_summaries}),
        }

    def _draft_core_steps(
        self,
        *,
        lesson_structure: LessonStructure,
        evidence_by_objective: dict[str, StepEvidencePlan],
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        textbook_records: list[dict[str, Any]],
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        """Draft each core step from its blueprint and grounded textbook evidence."""
        drafted_steps: list[dict[str, Any]] = []
        evidence_summaries: list[dict[str, Any]] = []

        for blueprint in lesson_structure.blueprints:
            lesson_objective_id = blueprint.lesson_objective_id
            evidence_plan = evidence_by_objective[lesson_objective_id]
            evidence_bundle = select_textbook_records(
                evidence_plan.selected_record_ids,
                textbook_records,
            )
            evidence_summaries.append(
                summarize_evidence_bundle(
                    lesson_objective_id=lesson_objective_id,
                    evidence_bundle=evidence_bundle,
                )
            )
            step_result = self.core_step_writer(
                **self._prepare_core_step_inputs(
                    lesson_structure=lesson_structure,
                    lesson_objective_id=lesson_objective_id,
                    scope_context=scope_context,
                    curriculum_context=curriculum_context,
                    evidence_plan=evidence_plan,
                    evidence_bundle=evidence_bundle,
                )
            )
            drafted_steps.append(
                read_validated_model(
                    step_result.core_step,
                    label="core_step",
                    model_type=PlannerPlanStep,
                ).model_dump()
            )

        return drafted_steps, evidence_summaries

    def _draft_global_steps(
        self,
        *,
        lesson_structure: LessonStructure,
        core_steps: list[dict[str, Any]],
        evidence_summaries: list[dict[str, Any]],
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
    ) -> dict[str, Any]:
        """Draft the intro and evaluation steps around completed core steps."""
        global_result = self.global_step_writer(
            **self._prepare_global_step_inputs(
                lesson_structure=lesson_structure,
                core_steps=core_steps,
                evidence_summaries=evidence_summaries,
                scope_context=scope_context,
                curriculum_context=curriculum_context,
            )
        )
        return read_validated_model(
            global_result.global_steps,
            label="global_steps",
            model_type=GlobalStepSet,
        ).model_dump()


class GlobalRlmLessonDraftingModule(LessonDraftingModuleBase):
    """Draft a full lesson after selecting evidence for all KCs in one coordinated RLM pass."""

    def __init__(
        self,
        *,
        rlm_max_iterations: int,
        rlm_max_llm_calls: int,
        rlm_verbose: bool,
        rlm_sub_lm: Any | None = None,
        final_writer_mode: str,
    ) -> None:
        super().__init__(final_writer_mode=final_writer_mode)
        self.selector = LessonPlanRLM(
            SelectAllStepEvidenceSignature,
            **build_rlm_runtime_options(
                rlm_max_iterations=rlm_max_iterations,
                rlm_max_llm_calls=rlm_max_llm_calls,
                rlm_verbose=rlm_verbose,
                rlm_tools=build_rlm_tools(),
                rlm_sub_lm=rlm_sub_lm,
            ),
        )

    def forward(
        self,
        *,
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        subtopic_corpus: dict[str, Any],
        record_catalog: dict[str, Any],
        textbook_records: list[dict[str, Any]],
        resolved_kcs: list[dict[str, Any]],
        lesson_plan_objectives: list[dict[str, Any]],
        core_step_blueprints: list[dict[str, Any]],
    ) -> dspy.Prediction:
        """Select evidence for the whole lesson, then draft the core and global steps."""
        lesson_structure = build_lesson_structure_from_payload(
            lesson_plan_objectives=lesson_plan_objectives,
            core_step_blueprints=core_step_blueprints,
            resolved_kcs=resolved_kcs,
        )
        evidence_by_objective = self._select_evidence_for_lesson(
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            lesson_structure=lesson_structure,
            subtopic_corpus=subtopic_corpus,
            record_catalog=record_catalog,
            textbook_records=textbook_records,
        )
        core_steps, evidence_summaries = self._draft_core_steps(
            lesson_structure=lesson_structure,
            evidence_by_objective=evidence_by_objective,
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            textbook_records=textbook_records,
        )
        global_steps = self._draft_global_steps(
            lesson_structure=lesson_structure,
            core_steps=core_steps,
            evidence_summaries=evidence_summaries,
            scope_context=scope_context,
            curriculum_context=curriculum_context,
        )

        return dspy.Prediction(
            step_evidence_plans={
                "evidence_plans": [
                    evidence_by_objective[item.lesson_objective_id].model_dump()
                    for item in lesson_structure.objectives
                ]
            },
            core_steps=core_steps,
            global_steps=global_steps,
            evidence_summaries=evidence_summaries,
        )

    def _select_evidence_for_lesson(
        self,
        *,
        lesson_structure: LessonStructure,
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        subtopic_corpus: dict[str, Any],
        record_catalog: dict[str, Any],
        textbook_records: list[dict[str, Any]],
    ) -> dict[str, StepEvidencePlan]:
        """Return one validated evidence plan per lesson objective."""
        selection_result = self.selector(
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            lesson_objectives=[item.model_dump() for item in lesson_structure.objectives],
            knowledge_components=[
                lesson_structure.kcs_by_objective_id[item.lesson_objective_id].model_dump()
                for item in lesson_structure.objectives
            ],
            subtopic_corpus=subtopic_corpus,
            record_catalog=record_catalog,
        )
        evidence_by_objective = index_step_evidence_plans(
            selection_result.step_evidence_plans,
            label="step_evidence_plans",
        )
        for lesson_objective in lesson_structure.objectives:
            evidence_plan = evidence_by_objective.get(lesson_objective.lesson_objective_id)
            if evidence_plan is None:
                raise ValueError(
                    "missing step evidence plan for lesson objective: "
                    f"{lesson_objective.lesson_objective_id}"
                )
            candidate_kc = lesson_structure.kcs_by_objective_id.get(
                lesson_objective.lesson_objective_id
            )
            try:
                ensure_evidence_matches_objective(
                    evidence_plan,
                    lesson_objective=lesson_objective,
                    textbook_records=textbook_records,
                    candidate_kc=candidate_kc,
                )
            except ValueError:
                repaired_plan = (
                    build_supported_evidence_plan(
                        lesson_objective=lesson_objective,
                        candidate_kc=candidate_kc,
                        textbook_records=textbook_records,
                    )
                    if candidate_kc is not None
                    else None
                )
                if repaired_plan is None:
                    raise
                ensure_evidence_matches_objective(
                    repaired_plan,
                    lesson_objective=lesson_objective,
                    textbook_records=textbook_records,
                    candidate_kc=candidate_kc,
                )
                evidence_by_objective[lesson_objective.lesson_objective_id] = repaired_plan
        return evidence_by_objective


class PerObjectiveRlmLessonDraftingModule(LessonDraftingModuleBase):
    """Draft a lesson by selecting evidence separately for each lesson objective."""

    def __init__(
        self,
        *,
        rlm_max_iterations: int,
        rlm_max_llm_calls: int,
        rlm_verbose: bool,
        rlm_sub_lm: Any | None = None,
        final_writer_mode: str,
    ) -> None:
        super().__init__(final_writer_mode=final_writer_mode)
        self.selector = LessonPlanRLM(
            SelectStepEvidenceSignature,
            **build_rlm_runtime_options(
                rlm_max_iterations=rlm_max_iterations,
                rlm_max_llm_calls=rlm_max_llm_calls,
                rlm_verbose=rlm_verbose,
                rlm_tools=build_rlm_tools(),
                rlm_sub_lm=rlm_sub_lm,
            ),
        )

    def forward(
        self,
        *,
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        subtopic_corpus: dict[str, Any],
        record_catalog: dict[str, Any],
        textbook_records: list[dict[str, Any]],
        resolved_kcs: list[dict[str, Any]],
        lesson_plan_objectives: list[dict[str, Any]],
        core_step_blueprints: list[dict[str, Any]],
    ) -> dspy.Prediction:
        """Select evidence per objective, then draft the core and global lesson steps."""
        lesson_structure = build_lesson_structure_from_payload(
            lesson_plan_objectives=lesson_plan_objectives,
            core_step_blueprints=core_step_blueprints,
            resolved_kcs=resolved_kcs,
        )
        step_evidence_plans = self._select_evidence_per_objective(
            lesson_structure=lesson_structure,
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            subtopic_corpus=subtopic_corpus,
            record_catalog=record_catalog,
            textbook_records=textbook_records,
        )
        core_steps, evidence_summaries = self._draft_core_steps(
            lesson_structure=lesson_structure,
            evidence_by_objective={item.lesson_objective_id: item for item in step_evidence_plans},
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            textbook_records=textbook_records,
        )
        global_steps = self._draft_global_steps(
            lesson_structure=lesson_structure,
            core_steps=core_steps,
            evidence_summaries=evidence_summaries,
            scope_context=scope_context,
            curriculum_context=curriculum_context,
        )

        return dspy.Prediction(
            step_evidence_plans={
                "evidence_plans": [item.model_dump() for item in step_evidence_plans]
            },
            core_steps=core_steps,
            global_steps=global_steps,
            evidence_summaries=evidence_summaries,
        )

    def _select_evidence_per_objective(
        self,
        *,
        lesson_structure: LessonStructure,
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        subtopic_corpus: dict[str, Any],
        record_catalog: dict[str, Any],
        textbook_records: list[dict[str, Any]],
    ) -> list[StepEvidencePlan]:
        """Build and validate one evidence plan for each lesson objective."""
        evidence_plans: list[StepEvidencePlan] = []
        for blueprint in lesson_structure.blueprints:
            lesson_objective = lesson_structure.objectives_by_id[blueprint.lesson_objective_id]
            selection_result = self.selector(
                scope_context=scope_context,
                curriculum_context=curriculum_context,
                lesson_objective=lesson_objective.model_dump(),
                knowledge_component=lesson_structure.kcs_by_objective_id[
                    lesson_objective.lesson_objective_id
                ].model_dump(),
                subtopic_corpus=subtopic_corpus,
                record_catalog=record_catalog,
            )
            evidence_plan = read_validated_model(
                selection_result.step_evidence_plan,
                label="step_evidence_plan",
                model_type=StepEvidencePlan,
            )
            candidate_kc = lesson_structure.kcs_by_objective_id.get(
                lesson_objective.lesson_objective_id
            )
            try:
                ensure_evidence_matches_objective(
                    evidence_plan,
                    lesson_objective=lesson_objective,
                    textbook_records=textbook_records,
                    candidate_kc=candidate_kc,
                )
            except ValueError:
                repaired_plan = (
                    build_supported_evidence_plan(
                        lesson_objective=lesson_objective,
                        candidate_kc=candidate_kc,
                        textbook_records=textbook_records,
                    )
                    if candidate_kc is not None
                    else None
                )
                if repaired_plan is None:
                    raise
                ensure_evidence_matches_objective(
                    repaired_plan,
                    lesson_objective=lesson_objective,
                    textbook_records=textbook_records,
                    candidate_kc=candidate_kc,
                )
                evidence_plan = repaired_plan
            evidence_plans.append(evidence_plan)
        return evidence_plans


class LessonPlanGeneratorModule(dspy.Module):
    """Top-level DSPy program for KC planning, evidence selection, and step drafting."""

    def __init__(
        self,
        *,
        rlm_max_iterations: int,
        rlm_max_llm_calls: int,
        rlm_verbose: bool,
        rlm_sub_lm: Any | None = None,
        final_writer_mode: str = "chain_of_thought",
    ) -> None:
        super().__init__()
        self.final_writer_mode = str(final_writer_mode or "").strip().lower()
        if self.final_writer_mode not in FINAL_WRITER_MODES:
            raise ValueError(f"unsupported lesson plan final writer mode: {final_writer_mode}")
        self.kc_planner = KCPlanningModule(
            rlm_max_iterations=rlm_max_iterations,
            rlm_max_llm_calls=rlm_max_llm_calls,
            rlm_verbose=rlm_verbose,
            rlm_sub_lm=rlm_sub_lm,
        )
        self.global_rlm_strategy = GlobalRlmLessonDraftingModule(
            rlm_max_iterations=rlm_max_iterations,
            rlm_max_llm_calls=rlm_max_llm_calls,
            rlm_verbose=rlm_verbose,
            rlm_sub_lm=rlm_sub_lm,
            final_writer_mode=self.final_writer_mode,
        )
        self.per_kc_rlm_strategy = PerObjectiveRlmLessonDraftingModule(
            rlm_max_iterations=rlm_max_iterations,
            rlm_max_llm_calls=rlm_max_llm_calls,
            rlm_verbose=rlm_verbose,
            rlm_sub_lm=rlm_sub_lm,
            final_writer_mode=self.final_writer_mode,
        )

    def forward(
        self,
        *,
        scope_context: dict[str, Any],
        curriculum_context: dict[str, Any],
        kc_derivation_manifest: dict[str, Any],
        subtopic_corpus: dict[str, Any],
        record_catalog: dict[str, Any],
        curriculum_objectives: list[dict[str, Any]],
        textbook_records: list[dict[str, Any]],
        evidence_selection_strategy: str,
    ) -> dspy.Prediction:
        """Run KC planning first, then draft the lesson with the selected evidence strategy."""
        planning = self.kc_planner(
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            kc_derivation_manifest=kc_derivation_manifest,
            subtopic_corpus=subtopic_corpus,
            record_catalog=record_catalog,
            curriculum_objectives=curriculum_objectives,
        )

        strategy_module = self._strategy_module_for(evidence_selection_strategy)
        if strategy_module is None:
            raise ValueError(
                "unsupported lesson plan evidence selection strategy: "
                f"{evidence_selection_strategy}"
            )

        drafting = strategy_module(
            scope_context=scope_context,
            curriculum_context=curriculum_context,
            subtopic_corpus=subtopic_corpus,
            record_catalog=record_catalog,
            textbook_records=textbook_records,
            resolved_kcs=planning.resolved_kcs,
            lesson_plan_objectives=planning.lesson_plan_objectives,
            core_step_blueprints=planning.core_step_blueprints,
        )

        return dspy.Prediction(
            kc_plan=planning.kc_plan,
            resolved_kcs=planning.resolved_kcs,
            lesson_plan_objectives=planning.lesson_plan_objectives,
            core_step_blueprints=planning.core_step_blueprints,
            step_evidence_plans=drafting.step_evidence_plans,
            core_steps=drafting.core_steps,
            global_steps=drafting.global_steps,
            evidence_summaries=drafting.evidence_summaries,
        )

    def _strategy_module_for(self, strategy: str) -> dspy.Module | None:
        """Resolve the drafting strategy module for the requested evidence-selection mode."""
        return {
            "global_rlm": self.global_rlm_strategy,
            "per_kc_rlm": self.per_kc_rlm_strategy,
        }.get(strategy)
