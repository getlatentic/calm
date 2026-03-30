import dspy

from app.domains.lesson_generator.schemas.session_plan import (
    CandidateKCPlan,
    GlobalStepSet,
    PlannerPlanStep,
    StepEvidencePlan,
    StepEvidencePlanningOutput,
)


class ReadSubtopicWithRLMSignature(dspy.Signature):
    """Derive textbook-supported candidate knowledge components (KCs) for one subtopic.

    Goal
    Produce `kc_plan` for core instruction only.

    Workflow rules
    1. Read `kc_derivation_manifest` first.
    2. Treat each context input as self-describing. Parse the payload once, then work from it.
    3. Use helper tools first for quick orientation before writing custom parsing code.
    4. Use `record_catalog` to identify valid supporting records.
    5. Inspect only the smallest set of `subtopic_corpus` records needed to decide KC
       boundaries and support.
    6. Return candidate KCs ordered from foundational understanding to later application.

    Decision rules
    - A knowledge component (KC) is one teachable unit for core instruction.
    - Each KC must map to exactly one curriculum objective.
    - One curriculum objective may yield zero, one, or multiple KCs only when the
      textbook supports distinct teachable units.
    - Do not force one KC per curriculum objective.
    - Worked examples and short practice are instructional blocks, not KCs.
    - Do not create KCs for introduction or evaluation.
    - Do not invent unsupported content, boundaries, or record ids.
    - Sibling KCs for the same curriculum objective must differ in `kc_focus` or in
      `source_form` / `target_form`.

    Output requirements
    - Return `candidate_kcs` only.
    - Every KC must cite real `supporting_record_ids` from `record_catalog`.
    - `kc_type` must be one of: concept, procedure, representation.
    - Every KC must include `kc_focus`.
    - Include `source_form` and `target_form` only for representation-transform KCs.
    """

    subtopic_corpus = dspy.InputField(
        desc=(
            "Raw textbook records for the selected subtopic. Inspect only targeted "
            "records needed to decide KC boundaries and support."
        )
    )

    scope_context = dspy.InputField(
        desc=(
            "Lesson scope envelope. Contains subject, grade, term, week, theme, "
            "topic, subtopic, and duration."
        )
    )

    curriculum_context = dspy.InputField(
        desc=(
            "Curriculum envelope for the selected subtopic. Contains curriculum "
            "objectives, teacher activities, student activities, materials, and "
            "optional evaluation or entry behaviour."
        )
    )

    kc_derivation_manifest = dspy.InputField(
        desc=(
            "Read first. Shape-only KC reference with the ordered curriculum "
            "objectives and textbook inventory for this subtopic."
        )
    )

    record_catalog = dspy.InputField(
        desc=(
            "Catalog of valid textbook record ids for this subtopic. "
            "supporting_record_ids must use only these exact ids."
        )
    )

    kc_plan: CandidateKCPlan = dspy.OutputField(
        desc="Candidate KC plan for core instruction."
    )


class SelectStepEvidenceSignature(dspy.Signature):
    """Choose the exact textbook records that should ground one lesson objective.

    Rules
    - Selected ids must refer to real records in the provided subtopic corpus.
    - Selected ids must stay inside the KC's `supporting_record_ids`.
    - Concept KCs need concept support.
    - Procedure and representation KCs need concept support, modeling support, and
      practice support.
    - Prefer modeling from `worked_example` records inside the KC support set.
    - If the KC support set has no `worked_example`, use `exercise_item` records
      from that same support set as the modeling fallback.
    - Do not invent ids or teaching content.
    """

    scope_context = dspy.InputField(
        desc=(
            "Lesson scope as a self-describing context envelope with keys "
            "_context_name, purpose, shape, field_meanings, and scope. The "
            "scope value has shape object{subject, track, grade, term, week, "
            "theme, topic, subtopic, duration_minutes}."
        )
    )
    curriculum_context = dspy.InputField(
        desc=(
            "Curriculum and scheme context as a self-describing context envelope "
            "with keys _context_name, purpose, shape, field_meanings, and "
            "curriculum."
        )
    )
    lesson_objective = dspy.InputField(
        desc="One lesson-plan objective linked to one curriculum objective."
    )
    knowledge_component = dspy.InputField(
        desc=(
            "The resolved KC for this lesson objective, including kc_focus, "
            "optional source_form/target_form, and the KC's supporting_record_ids. "
            "Use this as the semantic anchor for all selected evidence."
        )
    )
    subtopic_corpus = dspy.InputField(
        desc=(
            "All linked textbook records for the selected subtopic as a "
            "self-describing context envelope with keys _context_name, purpose, "
            "shape, field_meanings, and textbook_records. Each record has shape "
            "object{record_id, title, record_type, section_ref, heading_path, "
            "source_html_path, source_anchor_id, retrieval_text, content_excerpt, "
            "image_asset_count}."
        )
    )
    record_catalog = dspy.InputField(
        desc=(
            "Catalog of valid textbook record ids for the selected subtopic as a "
            "self-describing context envelope with keys _context_name, purpose, "
            "shape, field_meanings, and record_catalog. Return only exact "
            "record_id values from this catalog."
        )
    )

    step_evidence_plan: StepEvidencePlan = dspy.OutputField(
        desc=(
            "Return selected_record_ids plus grouped concept_record_ids, "
            "modeling_record_ids, practice_record_ids, and visual_record_ids for "
            "the lesson objective. Keep the selected ids aligned to the provided "
            "KC support set. Use only real record ids from the provided subtopic "
            "corpus."
        )
    )


class SelectAllStepEvidenceSignature(dspy.Signature):
    """Plan grounded textbook support for the full lesson objective set.

    Rules
    - Return one evidence plan per lesson objective.
    - Selected ids must refer to real records in the provided subtopic corpus.
    - Selected ids must stay inside each KC's `supporting_record_ids`.
    - Concept KCs need concept support.
    - Procedure and representation KCs need concept support, modeling support, and
      practice support.
    - Prefer modeling from `worked_example` records inside the KC support set.
    - If a KC support set has no `worked_example`, use `exercise_item` records
      from that same support set as the modeling fallback.
    - Prefer distinct primary support across KCs when possible, but do not leave a
      KC's support set.
    - Do not invent ids or author lesson steps.
    """

    scope_context = dspy.InputField(
        desc=(
            "Lesson scope as a self-describing context envelope with keys "
            "_context_name, purpose, shape, field_meanings, and scope."
        )
    )
    curriculum_context = dspy.InputField(
        desc=(
            "Curriculum and scheme context as a self-describing context envelope "
            "with keys _context_name, purpose, shape, field_meanings, and "
            "curriculum."
        )
    )
    lesson_objectives = dspy.InputField(
        desc="The final ordered lesson-plan objectives, each with kc_type and curriculum linkage."
    )
    knowledge_components = dspy.InputField(
        desc=(
            "The final ordered resolved KCs aligned to the lesson objectives. "
            "Each KC includes kc_focus, optional source_form/target_form, and "
            "supporting_record_ids. Use these KCs to keep evidence grounded to "
            "the intended KC semantics."
        )
    )
    subtopic_corpus = dspy.InputField(
        desc=(
            "All linked textbook records for the selected subtopic as a "
            "self-describing context envelope with keys _context_name, purpose, "
            "shape, field_meanings, and textbook_records. Each record has shape "
            "object{record_id, title, record_type, section_ref, heading_path, "
            "source_html_path, source_anchor_id, retrieval_text, content_excerpt, "
            "image_asset_count}."
        )
    )
    record_catalog = dspy.InputField(
        desc=(
            "Catalog of valid textbook record ids for the selected subtopic as a "
            "self-describing context envelope with keys _context_name, purpose, "
            "shape, field_meanings, and record_catalog. Every selected id in "
            "every StepEvidencePlan must be copied exactly from this catalog."
        )
    )

    step_evidence_plans: StepEvidencePlanningOutput = dspy.OutputField(
        desc=(
            "Return one StepEvidencePlan per lesson objective. Each "
            "lesson_objective_id must appear exactly once, and all selected ids "
            "must refer to real records from the provided corpus."
        )
    )


class GenerateCoreStepSignature(dspy.Signature):
    """Write one teacher-facing core step from already-selected textbook evidence.

    Rules
    - Use only the provided evidence bundle as grounding.
    - Do not invent references, examples, visuals, or media.
    - If a visual image block is used, it must point to a real grounded image
      asset from the evidence bundle.
    - If no grounded image asset exists in the evidence bundle, do not output a
      visual block with `variant='image'`.
    - Write mathematics with markdown math delimiters only: inline `$...$` and
      display `$$...$$`.
    - Do not use `\\(...\\)` or `\\[...\\]` delimiters.
    - If you use array-like LaTeX, separate columns with `&`, end rows with
      `\\\\`, and place `\\hline` only after completed rows.
    """

    scope_context = dspy.InputField(
        desc=(
            "Lesson scope as a self-describing context envelope with keys "
            "_context_name, purpose, shape, field_meanings, and scope."
        )
    )
    curriculum_context = dspy.InputField(
        desc=(
            "Curriculum and scheme context as a self-describing context envelope "
            "with keys _context_name, purpose, shape, field_meanings, and "
            "curriculum."
        )
    )
    lesson_objective = dspy.InputField(
        desc="One lesson-plan objective linked to one curriculum objective and KC type."
    )
    knowledge_component = dspy.InputField(
        desc=(
            "The resolved KC for this step, including kc_focus, optional "
            "source_form/target_form, and supporting_record_ids."
        )
    )
    step_blueprint = dspy.InputField(
        desc=(
            "One core-step blueprint linked to the lesson-plan objective and "
            "required block types."
        )
    )
    step_evidence_plan = dspy.InputField(
        desc="The selected supporting record ids and grouped evidence roles for this step."
    )
    evidence_bundle = dspy.InputField(
        desc=(
            "The actual selected textbook records for this step, as a structured "
            "payload under the key evidence. Each record uses the same "
            "subtopic-corpus shape. Use only this evidence as approved grounding, "
            "including any grounded image assets."
        )
    )

    core_step: PlannerPlanStep = dspy.OutputField(
        desc=(
            "Return one fully specified core step with step_kind='core', the "
            "same lesson_objective_id as the blueprint, the same kc_type as the "
            "lesson objective, title, content, mode, teacher activities, "
            "student activities, estimated minutes, and grounded blocks. Every "
            "core step must include an explanation block. Procedure and "
            "representation core steps must also include one worked_example "
            "block and one short practice block. Concept core steps may include "
            "a short practice block when helpful but must not introduce a "
            "worked example. Keep explanation, worked example, practice, and "
            "selected evidence aligned to the same kc_focus. If a visual image "
            "block is used, it must correspond to a real image asset from the "
            "evidence bundle. Write math using markdown math delimiters only: "
            "inline $...$ and display $$...$$. If you use array-like LaTeX, "
            "separate columns with &, end rows with \\\\, and place \\hline "
            "only after completed rows. Do not emit a single backslash as a row "
            "terminator."
        )
    )


class GenerateGlobalStepsSignature(dspy.Signature):
    """Write the lesson-wide intro and evaluation steps around the drafted core steps.

    Rules
    - Keep the intro and evaluation aligned to the resolved lesson objectives
      and drafted core steps.
    - The evaluation step must check every taught lesson objective and must not
      introduce untaught content.
    - Do not invent unsupported visuals or media.
    - Write mathematics with markdown math delimiters only: inline `$...$` and
      display `$$...$$`.
    """

    scope_context = dspy.InputField(
        desc=(
            "Lesson scope as a self-describing context envelope with keys "
            "_context_name, purpose, shape, field_meanings, and scope."
        )
    )
    curriculum_context = dspy.InputField(
        desc=(
            "Curriculum and scheme context as a self-describing context envelope "
            "with keys _context_name, purpose, shape, field_meanings, and "
            "curriculum."
        )
    )
    lesson_objectives = dspy.InputField(
        desc="Resolved lesson-plan objectives created from the compressed KC plan."
    )
    core_steps = dspy.InputField(desc="The generated core steps for the lesson-plan objectives.")
    evidence_summaries = dspy.InputField(
        desc="Summaries of the evidence bundles used for the core steps."
    )

    global_steps: GlobalStepSet = dspy.OutputField(
        desc=(
            "Return exactly one intro step and one evaluation step with "
            "instructional_type='check'. The evaluation step must act as an "
            "exit-ticket mastery check and include at least one practice block "
            "tagged with lesson_objective_id for each taught lesson objective. "
            "The intro step must not define instructional_type or "
            "lesson_objective_id."
        )
    )
