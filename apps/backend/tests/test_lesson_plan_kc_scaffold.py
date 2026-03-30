from types import SimpleNamespace

import dspy
import pytest
from dspy.signatures.signature import ensure_signature

from app.domains.lesson_generator.dspy.modules.generator import (
    GlobalRlmLessonDraftingModule,
    KCPlanningModule,
)
from app.domains.lesson_generator.dspy.pipeline_support import (
    build_lesson_structure_from_payload,
    build_supported_evidence_plan,
    normalize_candidate_kcs_for_support,
)
from app.domains.lesson_generator.dspy.signatures.generate_plan import (
    ReadSubtopicWithRLMSignature,
)
from app.domains.lesson_generator.generation_inputs import (
    build_kc_derivation_manifest,
    format_prompt_context,
)
from app.domains.lesson_generator.schemas.session_plan import (
    CandidateKC,
    LessonPlanObjective,
    StepEvidencePlan,
)


def _curriculum_objectives() -> list[dict[str, object]]:
    return [
        {
            "curriculum_objective_id": "cur_obj01",
            "objective_text": "Convert fractions to decimals and percentages",
            "objective_order": 1,
        }
    ]


def _textbook_records() -> list[dict[str, object]]:
    return [
        {
            "type": "textbook_record",
            "record_id": "tb-def-01",
            "title": "Meaning of percentage",
            "record_type": "definition",
            "section_ref": "tb-def-01",
            "retrieval_text": "A percentage means per hundred.",
            "content": "Percentage means parts out of one hundred.",
            "asset_refs": [],
        },
        {
            "type": "textbook_record",
            "record_id": "tb-ex-01",
            "title": "Convert 1/2 to 50%",
            "record_type": "worked_example",
            "section_ref": "tb-ex-01",
            "retrieval_text": "Convert one-half to fifty percent.",
            "content": "Multiply by 100 to express the fraction as a percentage.",
            "asset_refs": [{"asset_type": "image", "src": "https://example.com/image.png"}],
        },
    ]


def _record_catalog_context() -> dict[str, object]:
    return format_prompt_context(
        "record_catalog",
        [
            {
                "record_id": "tb-def-01",
                "title": "Meaning of percentage",
                "record_type": "definition",
                "section_ref": "tb-def-01",
                "source_html_path": None,
                "source_anchor_id": None,
                "has_image_asset": False,
            },
            {
                "record_id": "tb-ex-01",
                "title": "Convert 1/2 to 50%",
                "record_type": "worked_example",
                "section_ref": "tb-ex-01",
                "source_html_path": None,
                "source_anchor_id": None,
                "has_image_asset": True,
            },
        ],
    )


def _drafting_lesson_structure():
    return build_lesson_structure_from_payload(
        lesson_plan_objectives=[
            {
                "lesson_objective_id": "lop01",
                "objective_text": "Explain what percentage means",
                "objective_order": 1,
                "curriculum_objective_id": "cur_obj01",
                "curriculum_objective_text": "Convert fractions to decimals and percentages",
                "kc_type": "concept",
                "kc_focus": "meaning of percentage",
                "source_form": None,
                "target_form": None,
            }
        ],
        core_step_blueprints=[
            {
                "step_id": "step01",
                "lesson_objective_id": "lop01",
                "kc_type": "concept",
                "required_block_types": ["explanation"],
            }
        ],
        resolved_kcs=[
            {
                "kc_id": "kc01",
                "kc_type": "concept",
                "objective_text": "Explain what percentage means",
                "curriculum_objective_id": "cur_obj01",
                "kc_focus": "meaning of percentage",
                "supporting_record_ids": ["tb-def-01"],
            }
        ],
    )


def test_build_kc_derivation_manifest_is_shape_only():
    manifest = build_kc_derivation_manifest(
        curriculum_objectives=_curriculum_objectives(),
        textbook_records=_textbook_records(),
    )

    assert set(manifest) == {"curriculum_objective_map", "textbook_inventory"}
    assert manifest["curriculum_objective_map"] == [
        {
            "curriculum_objective_id": "cur_obj01",
            "objective_text": "Convert fractions to decimals and percentages",
            "objective_order": 1,
        }
    ]
    assert manifest["textbook_inventory"]["total_records"] == 2
    assert manifest["textbook_inventory"]["record_type_counts"] == {
        "definition": 1,
        "worked_example": 1,
    }
    assert manifest["textbook_inventory"]["record_ids_by_type"] == {
        "definition": ["tb-def-01"],
        "worked_example": ["tb-ex-01"],
    }
    assert manifest["textbook_inventory"]["record_ids_with_images"] == ["tb-ex-01"]
    assert "retrieval_text" not in str(manifest)
    assert "content_excerpt" not in str(manifest)


def test_kc_stage_signature_moves_rules_into_signature():
    signature = ensure_signature(ReadSubtopicWithRLMSignature)

    assert "kc_derivation_manifest" in signature.input_fields
    assert "Read `kc_derivation_manifest` first" in signature.instructions
    assert "One curriculum objective may yield zero, one, or multiple KCs" in signature.instructions
    assert "Do not force one KC per curriculum objective." in signature.instructions
    assert "Use helper tools first for quick orientation" in signature.instructions


def test_kc_planning_module_accepts_multiple_kcs_for_one_curriculum_objective():
    module = KCPlanningModule(
        rlm_max_iterations=1,
        rlm_max_llm_calls=1,
        rlm_verbose=False,
    )
    module.reader = lambda **_: SimpleNamespace(
        kc_plan={
            "candidate_kcs": [
                {
                    "kc_id": "kc01",
                    "kc_type": "concept",
                    "objective_text": "Explain what percentage means",
                    "curriculum_objective_id": "cur_obj01",
                    "kc_focus": "meaning of percentage",
                    "supporting_record_ids": ["tb-def-01"],
                },
                {
                    "kc_id": "kc02",
                    "kc_type": "procedure",
                    "objective_text": "Convert simple fractions to percentages",
                    "curriculum_objective_id": "cur_obj01",
                    "kc_focus": "convert simple fractions to percentages",
                    "source_form": "fraction",
                    "target_form": "percentage",
                    "supporting_record_ids": ["tb-ex-01"],
                },
            ]
        }
    )

    result = module.forward(
        scope_context=format_prompt_context(
            "scope",
            {
                "subject": "Mathematics",
                "track": "General",
                "grade": "JSS1",
                "term": "First Term",
                "week": 1,
                "theme": "Number",
                "topic": "Fractions",
                "subtopic": "Fractions and percentages",
                "duration_minutes": 40,
            },
        ),
        curriculum_context=format_prompt_context(
            "curriculum",
            {
                "curriculum_objectives": _curriculum_objectives(),
                "teacher_activities": [],
                "student_activities": [],
                "instructional_materials": [],
            },
        ),
        kc_derivation_manifest=format_prompt_context(
            "kc_derivation_manifest",
            build_kc_derivation_manifest(
                curriculum_objectives=_curriculum_objectives(),
                textbook_records=_textbook_records(),
            ),
        ),
        subtopic_corpus=format_prompt_context(
            "textbook_records",
            [
                {
                    "record_id": "tb-def-01",
                    "title": "Meaning of percentage",
                    "record_type": "definition",
                    "section_ref": "tb-def-01",
                    "heading_path": None,
                    "source_html_path": None,
                    "source_anchor_id": None,
                    "retrieval_text": "A percentage means per hundred.",
                    "content_excerpt": "Percentage means parts out of one hundred.",
                    "image_asset_count": 0,
                },
                {
                    "record_id": "tb-ex-01",
                    "title": "Convert 1/2 to 50%",
                    "record_type": "worked_example",
                    "section_ref": "tb-ex-01",
                    "heading_path": None,
                    "source_html_path": None,
                    "source_anchor_id": None,
                    "retrieval_text": "Convert one-half to fifty percent.",
                    "content_excerpt": "Multiply by 100 to express the fraction as a percentage.",
                    "image_asset_count": 1,
                },
            ],
        ),
        record_catalog=_record_catalog_context(),
        curriculum_objectives=_curriculum_objectives(),
    )

    assert len(result.kc_plan["candidate_kcs"]) == 2
    assert len(result.lesson_plan_objectives) == 2
    assert [item["curriculum_objective_id"] for item in result.lesson_plan_objectives] == [
        "cur_obj01",
        "cur_obj01",
    ]


def test_normalize_candidate_kcs_downgrades_unsupported_procedure_to_concept():
    candidate_kcs = [
        CandidateKC.model_validate(
            {
                "kc_id": "kc01",
                "kc_type": "procedure",
                "objective_text": "Convert simple fractions to percentages",
                "curriculum_objective_id": "cur_obj01",
                "kc_focus": "convert simple fractions to percentages",
                "source_form": "fraction",
                "target_form": "percentage",
                "supporting_record_ids": ["tb-def-01"],
            }
        )
    ]

    normalized = normalize_candidate_kcs_for_support(
        candidate_kcs,
        textbook_records=_textbook_records(),
    )

    assert normalized[0].kc_type == "concept"


def test_normalize_candidate_kcs_supplements_missing_concept_support():
    candidate_kcs = [
        CandidateKC.model_validate(
            {
                "kc_id": "kc01",
                "kc_type": "procedure",
                "objective_text": "Convert simple fractions to percentages",
                "curriculum_objective_id": "cur_obj01",
                "kc_focus": "convert simple fractions to percentages",
                "source_form": "fraction",
                "target_form": "percentage",
                "supporting_record_ids": ["tb-block-01"],
            }
        )
    ]
    textbook_records = [
        *_textbook_records(),
        {
            "type": "textbook_record",
            "record_id": "tb-block-01",
            "title": "Percentage practice",
            "record_type": "exercise_block",
            "section_ref": "tb-block-01",
            "retrieval_text": "Convert simple fractions to percentages.",
            "content": "Practice converting fractions to percentages.",
            "asset_refs": [],
        },
    ]
    lesson_objective = LessonPlanObjective.model_validate(
        {
            "lesson_objective_id": "lop01",
            "objective_text": "Convert simple fractions to percentages",
            "objective_order": 1,
            "curriculum_objective_id": "cur_obj01",
            "curriculum_objective_text": "Convert fractions to decimals and percentages",
            "kc_type": "procedure",
            "kc_focus": "convert simple fractions to percentages",
            "source_form": "fraction",
            "target_form": "percentage",
        }
    )

    normalized = normalize_candidate_kcs_for_support(
        candidate_kcs,
        textbook_records=textbook_records,
    )

    assert "tb-def-01" in normalized[0].supporting_record_ids
    assert "tb-ex-01" in normalized[0].supporting_record_ids

    evidence_plan = build_supported_evidence_plan(
        lesson_objective=lesson_objective,
        candidate_kc=normalized[0],
        textbook_records=textbook_records,
    )

    assert evidence_plan is not None
    assert evidence_plan.concept_record_ids == ["tb-def-01"]
    assert evidence_plan.modeling_record_ids == ["tb-ex-01"]
    assert evidence_plan.practice_record_ids == ["tb-block-01"]


def test_build_supported_evidence_plan_uses_support_set_only():
    lesson_objective = LessonPlanObjective.model_validate(
        {
            "lesson_objective_id": "lop01",
            "objective_text": "Convert simple fractions to percentages",
            "objective_order": 1,
            "curriculum_objective_id": "cur_obj01",
            "curriculum_objective_text": "Convert fractions to decimals and percentages",
            "kc_type": "procedure",
            "kc_focus": "convert simple fractions to percentages",
            "source_form": "fraction",
            "target_form": "percentage",
        }
    )
    candidate_kc = CandidateKC.model_validate(
        {
            "kc_id": "kc01",
            "kc_type": "procedure",
            "objective_text": "Convert simple fractions to percentages",
            "curriculum_objective_id": "cur_obj01",
            "kc_focus": "convert simple fractions to percentages",
            "source_form": "fraction",
            "target_form": "percentage",
            "supporting_record_ids": ["tb-def-01", "tb-ex-01", "tb-item-01"],
        }
    )
    textbook_records = [
        *_textbook_records(),
        {
            "type": "textbook_record",
            "record_id": "tb-item-01",
            "title": "Convert 3/4 to 75%",
            "record_type": "exercise_item",
            "section_ref": "tb-item-01",
            "retrieval_text": "Convert three-quarters to seventy-five percent.",
            "content": "Multiply by 100 to write the fraction as a percentage.",
            "asset_refs": [],
        },
    ]

    evidence_plan = build_supported_evidence_plan(
        lesson_objective=lesson_objective,
        candidate_kc=candidate_kc,
        textbook_records=textbook_records,
    )

    assert evidence_plan is not None
    assert set(evidence_plan.selected_record_ids) <= set(candidate_kc.supporting_record_ids)
    assert evidence_plan.concept_record_ids == ["tb-def-01"]
    assert evidence_plan.modeling_record_ids == ["tb-ex-01"]
    assert evidence_plan.practice_record_ids == ["tb-item-01"]


def test_kc_planning_module_rejects_unknown_supporting_record_ids():
    module = KCPlanningModule(
        rlm_max_iterations=1,
        rlm_max_llm_calls=1,
        rlm_verbose=False,
    )
    module.reader = lambda **_: SimpleNamespace(
        kc_plan={
            "candidate_kcs": [
                {
                    "kc_id": "kc01",
                    "kc_type": "concept",
                    "objective_text": "Explain what percentage means",
                    "curriculum_objective_id": "cur_obj01",
                    "kc_focus": "meaning of percentage",
                    "supporting_record_ids": ["tb-def-01"],
                },
                {
                    "kc_id": "kc02",
                    "kc_type": "procedure",
                    "objective_text": "Convert simple fractions to percentages",
                    "curriculum_objective_id": "cur_obj01",
                    "kc_focus": "convert simple fractions to percentages",
                    "source_form": "fraction",
                    "target_form": "percentage",
                    "supporting_record_ids": ["missing-record"],
                },
            ]
        }
    )

    with pytest.raises(
        ValueError,
        match="kc_plan references unknown supporting record_id: missing-record",
    ):
        module.forward(
            scope_context=format_prompt_context(
                "scope",
                {
                    "subject": "Mathematics",
                    "track": "General",
                    "grade": "JSS1",
                    "term": "First Term",
                    "week": 1,
                    "theme": "Number",
                    "topic": "Fractions",
                    "subtopic": "Fractions and percentages",
                    "duration_minutes": 40,
                },
            ),
            curriculum_context=format_prompt_context(
                "curriculum",
                {
                    "curriculum_objectives": _curriculum_objectives(),
                    "teacher_activities": [],
                    "student_activities": [],
                    "instructional_materials": [],
                },
            ),
            kc_derivation_manifest=format_prompt_context(
                "kc_derivation_manifest",
                build_kc_derivation_manifest(
                    curriculum_objectives=_curriculum_objectives(),
                    textbook_records=_textbook_records(),
                ),
            ),
            subtopic_corpus=format_prompt_context(
                "textbook_records",
                [],
            ),
            record_catalog=_record_catalog_context(),
            curriculum_objectives=_curriculum_objectives(),
        )


def test_global_drafting_module_validates_core_step_output():
    module = GlobalRlmLessonDraftingModule(
        rlm_max_iterations=1,
        rlm_max_llm_calls=1,
        rlm_verbose=False,
        final_writer_mode="chain_of_thought",
    )
    module.core_step_writer = lambda **_: SimpleNamespace(
        core_step={
            "step_id": "step01",
            "step_kind": "core",
            "kc_type": "concept",
            "lesson_objective_id": "lop01",
            "title": "Teach percentage meaning",
            "content": "Students attempt a quick task.",
            "blocks": [
                {
                    "id": "block01",
                    "type": "practice",
                    "question": "What does 50% mean?",
                    "answer": "Fifty out of one hundred.",
                }
            ],
            "estimated_minutes": 10,
            "teacher_activities": ["Ask a question."],
            "student_activities": ["Answer the question."],
        }
    )
    lesson_structure = _drafting_lesson_structure()
    evidence_plan = StepEvidencePlan.model_validate(
        {
            "lesson_objective_id": "lop01",
            "selected_record_ids": ["tb-def-01"],
            "concept_record_ids": ["tb-def-01"],
        }
    )

    with pytest.raises(ValueError, match="core steps require at least one explanation block"):
        module._draft_core_steps(
            lesson_structure=lesson_structure,
            evidence_by_objective={"lop01": evidence_plan},
            scope_context=format_prompt_context("scope", {"subject": "Mathematics"}),
            curriculum_context=format_prompt_context(
                "curriculum",
                {"curriculum_objectives": _curriculum_objectives()},
            ),
            textbook_records=_textbook_records(),
        )


def test_global_drafting_module_uses_chain_of_thought_for_final_writing():
    module = GlobalRlmLessonDraftingModule(
        rlm_max_iterations=1,
        rlm_max_llm_calls=1,
        rlm_verbose=False,
        final_writer_mode="chain_of_thought",
    )

    assert isinstance(module.core_step_writer, dspy.ChainOfThought)
    assert isinstance(module.global_step_writer, dspy.ChainOfThought)


def test_global_drafting_module_validates_global_steps_output():
    module = GlobalRlmLessonDraftingModule(
        rlm_max_iterations=1,
        rlm_max_llm_calls=1,
        rlm_verbose=False,
        final_writer_mode="chain_of_thought",
    )
    module.global_step_writer = lambda **_: SimpleNamespace(
        global_steps={
            "intro_step": {
                "step_id": "intro01",
                "step_kind": "intro",
                "title": "Warm-up",
                "content": "Recall what students already know.",
                "blocks": [],
                "estimated_minutes": 5,
                "teacher_activities": ["Activate prior knowledge."],
                "student_activities": ["Respond to the prompt."],
            },
            "evaluation_step": {
                "step_id": "eval01",
                "step_kind": "evaluation",
                "title": "Exit ticket",
                "content": "Check whether students can explain percentages.",
                "blocks": [
                    {
                        "id": "block01",
                        "type": "practice",
                        "question": "What does 25% mean?",
                        "answer": "Twenty-five out of one hundred.",
                    }
                ],
                "estimated_minutes": 5,
                "teacher_activities": ["Collect answers."],
                "student_activities": ["Complete the exit ticket."],
            },
        }
    )

    with pytest.raises(
        ValueError,
        match="evaluation practice blocks require lesson_objective_id",
    ):
        module._draft_global_steps(
            lesson_structure=_drafting_lesson_structure(),
            core_steps=[],
            evidence_summaries=[],
            scope_context=format_prompt_context("scope", {"subject": "Mathematics"}),
            curriculum_context=format_prompt_context(
                "curriculum",
                {"curriculum_objectives": _curriculum_objectives()},
            ),
        )
