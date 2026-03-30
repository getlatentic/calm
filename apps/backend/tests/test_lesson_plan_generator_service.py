import asyncio
import logging
from contextlib import nullcontext
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.domains.lesson_generator.normalizers import clean_latex as _clean_latex
from app.domains.lesson_generator.schemas.session_plan import PlannerPlanStep
from app.domains.lesson_generator.services import generator as generator_module
from app.domains.lesson_generator.services.generator import (
    LessonPlanGenerator,
    LessonPlanStatusLoggingCallback,
    normalize_session_plan_payload,
)


def test_clean_latex_repairs_array_rows_before_hline():
    broken = (
        "\\begin{array}{|c|c|} \\hline \\text{t} & \\text{u} \\ \\hline "
        "1 & 0 \\ \\hline \\end{array}"
    )

    assert _clean_latex(broken) == (
        "\n$$\n\\begin{array}{|c|c|} \\hline \\text{t} & \\text{u} \\\\ \\hline "
        "1 & 0 \\\\ \\hline \\end{array}\n$$\n"
    )


def test_clean_latex_decodes_escaped_newlines_and_delimiters():
    raw = r"Digits: \(1,000,000,000,000\)\nWords: one trillion"

    assert _clean_latex(raw) == "Digits: $1,000,000,000,000$\nWords: one trillion"


def test_normalize_session_plan_payload_normalizes_saved_steps():
    session_plan = {
        "steps": [
            {
                "step_id": "step-core-01",
                "step_kind": "core",
                "instructional_type": "explain_practice",
                "kc_type": "representation",
                "lesson_objective_id": "obj01",
                "title": "Practice",
                "content": r"Write \(1,000,000,000,000\)\nIn words.",
                "estimated_minutes": 10,
                "mode": "Practice",
                "teacher_activities": [],
                "student_activities": [],
                "blocks": [
                    {
                        "id": "block-exp-01",
                        "type": "explanation",
                        "content": r"A trillion is \(1,000,000,000,000\).",
                    },
                    {
                        "id": "block-pr-01",
                        "type": "practice",
                        "question": r"Write \(1,000,000,000,000\) in words.",
                        "answer": r"Digits: \(1,000,000,000,000\)\nWords: one trillion",
                        "hints": [r"Start with \(1,000,000,000,000\)."],
                    },
                ],
            }
        ]
    }

    normalized = normalize_session_plan_payload(session_plan)
    block = normalized["steps"][0]["blocks"][1]

    assert normalized["steps"][0]["content"] == "Write $1,000,000,000,000$\nIn words."
    assert block["question"] == "Write $1,000,000,000,000$ in words."
    assert block["answer"] == "Digits: $1,000,000,000,000$\nWords: one trillion"
    assert block["hints"] == ["Start with $1,000,000,000,000$."]


def test_planner_step_accepts_visual_without_grounding_metadata():
    step = PlannerPlanStep.model_validate(
        {
            "step_id": "step-core-01",
            "step_kind": "core",
            "instructional_type": "explain_example_practice",
            "kc_type": "procedure",
            "lesson_objective_id": "obj01",
            "title": "Counting chart",
            "content": "Use the chart.",
            "estimated_minutes": 10,
            "mode": "Demonstration",
            "teacher_activities": [],
            "student_activities": [],
            "blocks": [
                {
                    "id": "block-exp-01",
                    "type": "explanation",
                    "content": "Use the chart to model counting.",
                },
                {
                    "id": "block-we-01",
                    "type": "worked_example",
                    "problem": "Read the number shown on the chart.",
                    "steps": [{"label": "Step 1", "content": "Identify the digits."}],
                    "final_answer": "One million.",
                },
                {
                    "id": "block-pr-01",
                    "type": "practice",
                    "question": "Write the number shown on the chart.",
                    "answer": "One million.",
                    "hints": ["Read the place values from left to right."],
                },
                {
                    "id": "block-vis-01",
                    "type": "visual",
                    "variant": "image",
                    "url": "https://electricbookworks.github.io/siyavula-open-textbooks-images/items/images/web/ebw-jss1-01-004.png",
                    "caption": "Counting chart to one million and hundred-thousands.",
                },
            ],
        }
    )

    assert step.blocks[3].type == "visual"


def test_planner_step_derives_instructional_type_from_blocks():
    step = PlannerPlanStep.model_validate(
        {
            "step_id": "step-core-02",
            "step_kind": "core",
            "instructional_type": "practice",
            "kc_type": "concept",
            "lesson_objective_id": "obj02",
            "title": "Explain percentage",
            "content": "Explain what percentage means.",
            "estimated_minutes": 8,
            "mode": "Discussion",
            "teacher_activities": [],
            "student_activities": [],
            "blocks": [
                {
                    "id": "block-exp-02",
                    "type": "explanation",
                    "content": "A percentage means parts out of one hundred.",
                }
            ],
        }
    )

    assert step.instructional_type == "explain_only"


def test_lesson_plan_generator_does_not_configure_dspy(monkeypatch):
    configure_calls: list[dict[str, object]] = []
    settings = SimpleNamespace(lm=object(), callbacks=[])
    created_modules: list[dict[str, object]] = []

    monkeypatch.setattr(generator_module.dspy, "settings", settings)
    monkeypatch.setattr(
        generator_module.dspy,
        "configure",
        lambda **kwargs: configure_calls.append(kwargs),
    )
    monkeypatch.setattr(
        generator_module,
        "LessonPlanGeneratorModule",
        lambda **kwargs: created_modules.append(kwargs) or {"module_kwargs": kwargs},
    )

    first = LessonPlanGenerator()
    second = LessonPlanGenerator(final_writer_mode="predict")

    assert not configure_calls
    assert first.lm is settings.lm
    assert second.lm is settings.lm
    assert first.rlm_sub_lm is None
    assert second.rlm_sub_lm is None
    assert created_modules[0]["final_writer_mode"] == "chain_of_thought"
    assert created_modules[1]["final_writer_mode"] == "predict"


def test_status_callback_logs_handled_chatadapter_parse_fallback_as_info(caplog):
    logger = logging.getLogger("tests.lesson_generator.status")
    callback = LessonPlanStatusLoggingCallback(logger=logger)
    adapter = type("ChatAdapter", (), {"use_json_adapter_fallback": True})()

    caplog.set_level(logging.INFO, logger=logger.name)

    callback.on_adapter_parse_start(
        call_id="call-1",
        instance=adapter,
        inputs={"completion": "raw response"},
    )
    callback.on_adapter_parse_end(
        call_id="call-1",
        outputs=None,
        exception=ValueError("missing field header"),
    )

    assert "DSPy status: adapter parse fallback adapter=ChatAdapter" in caplog.text
    assert "fallback=JSONAdapter" in caplog.text
    assert not any(record.levelno >= logging.WARNING for record in caplog.records)


def test_status_callback_keeps_non_fallback_adapter_parse_failures_as_warnings(caplog):
    logger = logging.getLogger("tests.lesson_generator.status.no_fallback")
    callback = LessonPlanStatusLoggingCallback(logger=logger)
    adapter = type("ChatAdapter", (), {"use_json_adapter_fallback": False})()

    caplog.set_level(logging.INFO, logger=logger.name)

    callback.on_adapter_parse_start(
        call_id="call-2",
        instance=adapter,
        inputs={"completion": "raw response"},
    )
    callback.on_adapter_parse_end(
        call_id="call-2",
        outputs=None,
        exception=ValueError("missing field header"),
    )

    assert "DSPy status: adapter parse failed adapter=ChatAdapter" in caplog.text
    assert any(record.levelno == logging.WARNING for record in caplog.records)


class _AsyncResponder:
    def __init__(self, payload):
        self.payload = payload
        self.calls = []

    def __call__(self, **kwargs):
        self.calls.append(kwargs)
        return self.payload

    async def acall(self, **kwargs):
        self.calls.append(kwargs)
        return self.payload

    async def aforward(self, **kwargs):
        self.calls.append(kwargs)
        return self.payload


def test_lesson_plan_generator_runs_staged_flow(monkeypatch, tmp_path):
    monkeypatch.setattr(generator_module.dspy, "LM", lambda *args, **kwargs: object())
    monkeypatch.setattr(generator_module.dspy.settings, "context", lambda **kwargs: nullcontext())
    monkeypatch.setenv("LESSON_PLAN_DIAGNOSTICS_DIR", str(tmp_path))

    kc_plan = {
        "candidate_kcs": [
            {
                "kc_id": "kc01",
                "kc_type": "procedure",
                "objective_text": "Convert simple fractions to decimals",
                "curriculum_objective_id": "cur_obj01",
                "kc_focus": "convert simple fractions to decimals",
                "source_form": "fraction",
                "target_form": "decimal",
                "supporting_record_ids": [
                    "tb-decimals-concept",
                    "tb-decimals-model",
                    "tb-decimals-practice",
                ],
                "ordering_notes": "Teach after recalling fraction notation.",
            }
        ],
        "misconceptions": ["Confusing numerator and denominator roles."],
        "theme": "Number and Numeration",
        "entry_behaviour": ["Recall equivalent fractions."],
        "instructional_materials": ["Board", "Textbook"],
    }
    lesson_plan_objective = {
        "lesson_objective_id": "lop01",
        "objective_text": "Convert simple fractions to decimals",
        "objective_order": 1,
        "curriculum_objective_id": "cur_obj01",
        "curriculum_objective_text": "Convert fractions to decimals",
        "kc_type": "procedure",
        "kc_focus": "convert simple fractions to decimals",
        "source_form": "fraction",
        "target_form": "decimal",
    }
    step_blueprint = {
        "step_id": "step01",
        "lesson_objective_id": "lop01",
        "kc_type": "procedure",
        "required_block_types": ["explanation", "worked_example", "practice"],
    }
    step_evidence_plan = {
        "lesson_objective_id": "lop01",
        "selected_record_ids": [
            "tb-decimals-concept",
            "tb-decimals-model",
            "tb-decimals-practice",
        ],
        "concept_record_ids": ["tb-decimals-concept"],
        "modeling_record_ids": ["tb-decimals-model"],
        "practice_record_ids": ["tb-decimals-practice"],
        "visual_record_ids": ["tb-decimals-model"],
    }
    core_step = {
        "step_id": "step01",
        "step_kind": "core",
        "instructional_type": "explain_example_practice",
        "kc_type": "procedure",
        "lesson_objective_id": "lop01",
        "title": "Fractions to decimals",
        "content": (
            "Guide learners through converting common fractions to decimals such as "
            "\\(\\frac{1}{2}\\)."
        ),
        "estimated_minutes": 20,
        "mode": "Demonstration",
        "teacher_activities": ["Model the conversion."],
        "student_activities": ["Follow the worked example."],
        "blocks": [
            {
                "id": "block-exp-01",
                "type": "explanation",
                "content": (
                    "A fraction like \\(\\frac{1}{2}\\) can be written as a decimal.\n\n"
                    "\\begin{array}{|c|c|}\\hline \\text{t} & \\text{u} \\\\ \\hline "
                    "1 & 0 \\\\ \\hline \\end{array}"
                ),
            },
            {
                "id": "block-we-01",
                "type": "worked_example",
                "problem": "Convert \\(\\frac{1}{2}\\) to a decimal.",
                "steps": [
                    {"label": "Step 1", "content": "Think of \\(\\frac{1}{2}\\) as division."},
                    {"label": "Step 2", "content": "Compute \\(1 \\div 2 = 0.5\\)."},
                ],
                "final_answer": "\\(0.5\\)",
            },
            {
                "id": "block-pr-01",
                "type": "practice",
                "question": "Convert \\(\\frac{3}{4}\\) to a decimal.",
                "answer": "\\(0.75\\)",
                "hints": ["Think of the fraction as division."],
            },
            {
                "id": "block-vis-01",
                "type": "visual",
                "variant": "image",
                "url": "https://invalid.example/invented.png",
                "caption": "A grounded textbook visual for \\(\\frac{1}{2}\\).",
            },
        ],
    }
    global_steps = {
        "intro_step": {
            "step_id": "step-intro",
            "step_kind": "intro",
            "instructional_type": None,
            "kc_type": None,
            "lesson_objective_id": None,
            "title": "Introduction",
            "content": "Activate prior knowledge about fractions.",
            "estimated_minutes": 5,
            "mode": "Discussion",
            "teacher_activities": ["Ask recall questions."],
            "student_activities": ["Respond orally."],
            "blocks": [],
        },
        "evaluation_step": {
            "step_id": "step-evaluation",
            "step_kind": "evaluation",
            "instructional_type": "check",
            "kc_type": None,
            "lesson_objective_id": None,
            "title": "Evaluation",
            "content": "Check conversions across the lesson objective.",
            "estimated_minutes": 10,
            "mode": "Questioning",
            "teacher_activities": ["Ask exit questions."],
            "student_activities": ["Solve quick checks."],
            "blocks": [
                {
                    "id": "block-eval-01",
                    "type": "practice",
                    "question": "Convert \\(\\frac{1}{4}\\) to a decimal.",
                    "answer": "\\(0.25\\)",
                    "hints": ["Divide numerator by denominator."],
                    "lesson_objective_id": "lop01",
                }
            ],
        },
    }

    fake_lesson_plan_module = _AsyncResponder(
        SimpleNamespace(
            kc_plan=kc_plan,
            lesson_plan_objectives=[lesson_plan_objective],
            core_step_blueprints=[step_blueprint],
            step_evidence_plans={"evidence_plans": [step_evidence_plan]},
            core_steps=[core_step],
            global_steps=global_steps,
            evidence_summaries=[
                {
                    "lesson_objective_id": "lop01",
                    "records": [
                        {
                            "title": "Fractions to decimals",
                            "section_ref": "tb-decimals-model",
                            "record_type": "worked_example",
                            "asset_refs": [
                                {
                                    "asset_type": "image",
                                    "src": "https://electricbookworks.github.io/siyavula-open-textbooks-images/items/images/web/ebw-jss1-fractions-01.png",
                                }
                            ],
                        }
                    ],
                }
            ],
        )
    )

    generator = LessonPlanGenerator()
    generator.lesson_plan_module = fake_lesson_plan_module

    result = asyncio.run(
        generator.generate(
            session_context={
                "session_id": "S1",
                "subject": "Mathematics",
                "track": "General",
                "grade": "JSS1",
                "term": "First Term",
                "week": 1,
                "topic": "Fractions",
                "subtopic": "Fractions to decimals",
                "duration_minutes": 40,
                "session_objectives": ["Convert fractions to decimals"],
                "theme": "Number and Numeration",
                "performance_objectives": ["Convert fractions to decimals"],
                "entry_behaviour": ["Recall equivalent fractions"],
                "instructional_materials": ["Board"],
            },
            curriculum_context={
                "performance_objectives": ["Convert fractions to decimals"],
                "teacher_activities": ["Model the conversion"],
                "student_activities": ["Try the examples"],
                "instructional_materials": ["Board"],
                "evaluation_guide": ["Quick oral quiz"],
                "entry_behaviour": ["Recall equivalent fractions"],
            },
            reference_context=[
                {
                    "type": "textbook_record",
                    "title": "Fractions as decimals",
                    "section_ref": "tb-decimals-concept",
                    "record_id": "tb-decimals-concept",
                    "retrieval_text": (
                        "A fraction can be written as a decimal by dividing "
                        "the numerator by the denominator."
                    ),
                    "content": (
                        "A fraction can be written as a decimal by dividing "
                        "the numerator by the denominator."
                    ),
                    "record_type": "exposition",
                },
                {
                    "type": "textbook_record",
                    "title": "Fractions to decimals",
                    "section_ref": "tb-decimals-model",
                    "record_id": "tb-decimals-model",
                    "retrieval_text": "Convert fractions to decimals using worked examples.",
                    "content": "Convert fractions to decimals using worked examples.",
                    "record_type": "worked_example",
                    "asset_refs": [
                        {
                            "asset_type": "image",
                            "src": "https://electricbookworks.github.io/siyavula-open-textbooks-images/items/images/web/ebw-jss1-fractions-01.png",
                        }
                    ],
                    "source_html_path": "chapter-04.html",
                    "source_anchor_id": "ch04-b001",
                },
                {
                    "type": "textbook_record",
                    "title": "Practice converting fractions to decimals",
                    "section_ref": "tb-decimals-practice",
                    "record_id": "tb-decimals-practice",
                    "retrieval_text": (
                        "Practice converting fractions such as three-quarters to decimals."
                    ),
                    "content": "Practice converting fractions such as three-quarters to decimals.",
                    "record_type": "exercise_item",
                },
                {
                    "type": "textbook_record",
                    "title": "Highest common factor",
                    "section_ref": "tb-hcf",
                    "retrieval_text": "Find the highest common factor of whole numbers.",
                    "content": "Find the highest common factor of whole numbers.",
                    "record_type": "worked_example",
                },
            ],
            evidence_selection_strategy="per_kc_rlm",
        )
    )

    assert result.session_plan["lesson_plan_objectives"][0]["lesson_objective_id"] == "lop01"
    assert result.session_plan["lesson_plan_objectives"][0]["kc_type"] == "procedure"
    assert result.session_plan["lesson_plan_objectives"][0]["kc_focus"] == (
        "convert simple fractions to decimals"
    )
    assert [step["step_kind"] for step in result.session_plan["steps"]] == [
        "intro",
        "core",
        "evaluation",
    ]
    assert result.session_plan["references"] == ["Fractions to decimals (tb-decimals-model)"]
    core_blocks = result.session_plan["steps"][1]["blocks"]
    assert core_blocks[0]["content"] == (
        "A fraction like $\\frac{1}{2}$ can be written as a decimal.\n\n$$\n"
        "\\begin{array}{|c|c|}\\hline \\text{t} & \\text{u} \\\\ \\hline 1 & 0 "
        "\\\\ \\hline \\end{array}\n$$\n\n"
    )
    assert core_blocks[1]["problem"] == "Convert $\\frac{1}{2}$ to a decimal."
    assert core_blocks[1]["final_answer"] == "$0.5$"
    assert core_blocks[2]["question"] == "Convert $\\frac{3}{4}$ to a decimal."
    assert core_blocks[2]["answer"] == "$0.75$"
    assert core_blocks[3]["url"] == (
        "https://electricbookworks.github.io/siyavula-open-textbooks-images/items/images/web/ebw-jss1-fractions-01.png"
    )
    assert core_blocks[3]["source_record_id"] == "tb-decimals-model"
    assert core_blocks[3]["caption"] == "A grounded textbook visual for $\\frac{1}{2}$."
    assert core_blocks[3]["type"] == "visual"
    assert "kc_derivation_manifest" in fake_lesson_plan_module.calls[0]
    assert (
        fake_lesson_plan_module.calls[0]["kc_derivation_manifest"]["_context_name"]
        == "kc_derivation_manifest"
    )
    assert fake_lesson_plan_module.calls[0]["evidence_selection_strategy"] == "per_kc_rlm"
    assert result.run_metadata["prompt_inputs"]["final_writer_mode"] == "chain_of_thought"
    diagnostic_log_path = result.run_metadata["diagnostic_log_path"]
    assert diagnostic_log_path is not None
    diagnostic_log = Path(diagnostic_log_path).read_text(encoding="utf-8")
    assert "## Original Input" in diagnostic_log
    assert "**Subject**" in diagnostic_log
    assert "Mathematics" in diagnostic_log
    assert "## Original Curriculum Context" in diagnostic_log
    assert "Model the conversion" in diagnostic_log
    assert "Try the examples" in diagnostic_log
    assert "## Original Curriculum Objectives" in diagnostic_log
    assert "Convert fractions to decimals" in diagnostic_log
    assert "### Record Catalog" in diagnostic_log
    assert "### KC Derivation Manifest" in diagnostic_log
    assert "## Original Subtopic Textbook Content" in diagnostic_log
    assert (
        "A fraction can be written as a decimal by dividing the numerator by the denominator."
    ) in diagnostic_log
    assert "## Intermediate Data" in diagnostic_log
    assert "### Candidate KC Plan JSON" in diagnostic_log
    assert "## New Lesson Objectives" in diagnostic_log
    assert "lop01" in diagnostic_log
    assert "## New Knowledge Components" in diagnostic_log
    assert "kc01" in diagnostic_log
    assert "## Step Evidence Plans" in diagnostic_log
    assert "Selected Record IDs" in diagnostic_log
    assert "Modeling Record IDs" in diagnostic_log
    assert "tb-decimals-model" in diagnostic_log
    assert "### Evidence Summaries" in diagnostic_log
    assert "### Draft Core Steps" in diagnostic_log
    assert "## Consistency Checks" in diagnostic_log
    assert "## Final Output" in diagnostic_log
    assert "### Final Session Plan JSON" in diagnostic_log
    assert "## Final Session Plan Steps" in diagnostic_log
    assert "step01" in diagnostic_log


def test_lesson_plan_generator_rejects_model_authored_references(monkeypatch):
    monkeypatch.setattr(generator_module.dspy, "LM", lambda *args, **kwargs: object())
    monkeypatch.setattr(generator_module.dspy.settings, "context", lambda **kwargs: nullcontext())

    kc_plan = {
        "candidate_kcs": [
            {
                "kc_id": "kc01",
                "kc_type": "procedure",
                "objective_text": "Convert simple fractions to decimals",
                "curriculum_objective_id": "cur_obj01",
                "kc_focus": "convert simple fractions to decimals",
                "supporting_record_ids": ["tb-decimals"],
            }
        ],
        "references": ["Invented reference"],
    }

    fake_lesson_plan_module = _AsyncResponder(SimpleNamespace(kc_plan=kc_plan))

    generator = LessonPlanGenerator()
    generator.lesson_plan_module = fake_lesson_plan_module

    with pytest.raises(ValueError, match="kc plan validation failed"):
        asyncio.run(
            generator.generate(
                session_context={
                    "session_id": "S1",
                    "subject": "Mathematics",
                    "track": "General",
                    "grade": "JSS1",
                    "term": "First Term",
                    "week": 1,
                    "topic": "Fractions",
                    "subtopic": "Fractions to decimals",
                    "duration_minutes": 40,
                    "session_objectives": ["Convert fractions to decimals"],
                },
                curriculum_context={
                    "performance_objectives": ["Convert fractions to decimals"],
                },
                reference_context=[
                    {
                        "type": "textbook_record",
                        "title": "Fractions to decimals",
                        "section_ref": "tb-decimals",
                        "retrieval_text": (
                            "Convert fractions to decimals and decimals to fractions."
                        ),
                    }
                ],
            )
        )


def test_lesson_plan_generator_supports_global_evidence_strategy(monkeypatch):
    monkeypatch.setattr(generator_module.dspy, "LM", lambda *args, **kwargs: object())
    monkeypatch.setattr(generator_module.dspy.settings, "context", lambda **kwargs: nullcontext())

    kc_plan = {
        "candidate_kcs": [
            {
                "kc_id": "kc01",
                "kc_type": "concept",
                "objective_text": "Explain the meaning of a fraction",
                "curriculum_objective_id": "cur_obj01",
                "kc_focus": "meaning of a fraction",
                "supporting_record_ids": ["tb-fractions-01"],
            },
            {
                "kc_id": "kc02",
                "kc_type": "representation",
                "objective_text": "Write simple fractions in words and symbols",
                "curriculum_objective_id": "cur_obj01",
                "kc_focus": "write simple fractions in words and symbols",
                "source_form": "words",
                "target_form": "symbols",
                "supporting_record_ids": ["tb-fractions-02-note", "tb-fractions-02-item"],
            },
        ],
    }
    all_step_evidence_plans = {
        "evidence_plans": [
            {
                "lesson_objective_id": "lop01",
                "selected_record_ids": ["tb-fractions-01"],
                "concept_record_ids": ["tb-fractions-01"],
                "modeling_record_ids": [],
                "practice_record_ids": [],
                "visual_record_ids": [],
            },
            {
                "lesson_objective_id": "lop02",
                "selected_record_ids": ["tb-fractions-02-note", "tb-fractions-02-item"],
                "concept_record_ids": ["tb-fractions-02-note"],
                "modeling_record_ids": ["tb-fractions-02-item"],
                "practice_record_ids": ["tb-fractions-02-item"],
                "visual_record_ids": [],
            },
        ]
    }
    core_steps = [
        {
            "step_id": "step01",
            "step_kind": "core",
            "instructional_type": "explain_only",
            "kc_type": "concept",
            "lesson_objective_id": "lop01",
            "title": "Meaning of fraction",
            "content": "Explain the meaning of a fraction.",
            "estimated_minutes": 15,
            "mode": "Discussion",
            "teacher_activities": ["Define fraction."],
            "student_activities": ["Listen and respond."],
            "blocks": [
                {
                    "id": "block-exp-01",
                    "type": "explanation",
                    "content": "A fraction is part of a whole.",
                }
            ],
        },
        {
            "step_id": "step02",
            "step_kind": "core",
            "instructional_type": "explain_example_practice",
            "kc_type": "representation",
            "lesson_objective_id": "lop02",
            "title": "Write fractions",
            "content": "Write fractions in words and symbols.",
            "estimated_minutes": 15,
            "mode": "Practice",
            "teacher_activities": ["Model examples."],
            "student_activities": ["Write examples."],
            "blocks": [
                {
                    "id": "block-exp-02",
                    "type": "explanation",
                    "content": "A fraction can be written with numerator and denominator.",
                },
                {
                    "id": "block-we-02",
                    "type": "worked_example",
                    "problem": "Write one-half as a symbol.",
                    "steps": [
                        {
                            "label": "Step 1",
                            "content": "Use 1 as the numerator and 2 as the denominator.",
                        }
                    ],
                    "final_answer": "$\\frac{1}{2}$",
                },
                {
                    "id": "block-pr-02",
                    "type": "practice",
                    "question": "Write one-half as a symbol.",
                    "answer": "$\\frac{1}{2}$",
                    "hints": ["Use numerator over denominator."],
                },
            ],
        },
    ]
    global_steps = {
        "intro_step": {
            "step_id": "step-intro",
            "step_kind": "intro",
            "instructional_type": None,
            "kc_type": None,
            "lesson_objective_id": None,
            "title": "Introduction",
            "content": "Recall sharing objects equally.",
            "estimated_minutes": 5,
            "mode": "Discussion",
            "teacher_activities": [],
            "student_activities": [],
            "blocks": [],
        },
        "evaluation_step": {
            "step_id": "step-evaluation",
            "step_kind": "evaluation",
            "instructional_type": "check",
            "kc_type": None,
            "lesson_objective_id": None,
            "title": "Evaluation",
            "content": "Classwork on fraction notation.",
            "estimated_minutes": 10,
            "mode": "Questioning",
            "teacher_activities": [],
            "student_activities": [],
            "blocks": [
                {
                    "id": "block-eval-01",
                    "type": "practice",
                    "question": "State what a fraction represents.",
                    "answer": "A fraction represents equal parts of a whole.",
                    "lesson_objective_id": "lop01",
                },
                {
                    "id": "block-eval-02",
                    "type": "practice",
                    "question": "Write one-half as a symbol.",
                    "answer": "$\\frac{1}{2}$",
                    "lesson_objective_id": "lop02",
                },
            ],
        },
    }

    lesson_plan_objectives = [
        {
            "lesson_objective_id": "lop01",
            "objective_text": "Explain the meaning of a fraction",
            "objective_order": 1,
            "curriculum_objective_id": "cur_obj01",
            "curriculum_objective_text": "Explain the meaning of a fraction",
            "kc_type": "concept",
            "kc_focus": "meaning of a fraction",
        },
        {
            "lesson_objective_id": "lop02",
            "objective_text": "Write simple fractions in words and symbols",
            "objective_order": 2,
            "curriculum_objective_id": "cur_obj01",
            "curriculum_objective_text": "Explain the meaning of a fraction",
            "kc_type": "representation",
            "kc_focus": "write simple fractions in words and symbols",
            "source_form": "words",
            "target_form": "symbols",
        },
    ]
    step_blueprints = [
        {
            "step_id": "step01",
            "lesson_objective_id": "lop01",
            "kc_type": "concept",
            "required_block_types": ["explanation"],
        },
        {
            "step_id": "step02",
            "lesson_objective_id": "lop02",
            "kc_type": "representation",
            "required_block_types": ["explanation", "worked_example", "practice"],
        },
    ]
    fake_lesson_plan_module = _AsyncResponder(
        SimpleNamespace(
            kc_plan=kc_plan,
            lesson_plan_objectives=lesson_plan_objectives,
            core_step_blueprints=step_blueprints,
            step_evidence_plans=all_step_evidence_plans,
            core_steps=core_steps,
            global_steps=global_steps,
            evidence_summaries=[
                {
                    "lesson_objective_id": "lop01",
                    "records": [
                        {
                            "title": "Meaning of a fraction",
                            "section_ref": "tb-fractions-01",
                            "record_type": "explanation",
                            "asset_refs": [],
                        }
                    ],
                },
                {
                    "lesson_objective_id": "lop02",
                    "records": [
                        {
                            "title": "Writing fractions",
                            "section_ref": "tb-fractions-02-item",
                            "record_type": "exercise_item",
                            "asset_refs": [],
                        }
                    ],
                },
            ],
        )
    )

    generator = LessonPlanGenerator()
    generator.lesson_plan_module = fake_lesson_plan_module

    result = asyncio.run(
        generator.generate(
            session_context={
                "session_id": "S2",
                "subject": "Mathematics",
                "track": "General",
                "grade": "JSS1",
                "term": "First Term",
                "week": 1,
                "topic": "Fractions",
                "subtopic": "Meaning of fraction",
                "duration_minutes": 40,
                "session_objectives": ["Explain the meaning of a fraction"],
            },
            curriculum_context={
                "curriculum_objectives": [
                    {
                        "curriculum_objective_id": "cur_obj01",
                        "objective_text": "Explain the meaning of a fraction",
                        "objective_order": 1,
                    }
                ],
                "teacher_activities": ["Use objects to explain fractions"],
                "student_activities": ["Write fractions"],
            },
            reference_context=[
                {
                    "type": "textbook_record",
                    "title": "Meaning of a fraction",
                    "section_ref": "tb-fractions-01",
                    "record_id": "tb-fractions-01",
                    "retrieval_text": "A fraction is part of a whole.",
                    "content": "A fraction is part of a whole.",
                    "record_type": "note",
                },
                {
                    "type": "textbook_record",
                    "title": "Writing fractions note",
                    "section_ref": "tb-fractions-02-note",
                    "record_id": "tb-fractions-02-note",
                    "retrieval_text": "Fractions can be written in words and symbols.",
                    "content": "Fractions can be written in words and symbols.",
                    "record_type": "note",
                },
                {
                    "type": "textbook_record",
                    "title": "Writing fractions",
                    "section_ref": "tb-fractions-02-item",
                    "record_id": "tb-fractions-02-item",
                    "retrieval_text": "Write fractions in words and symbols.",
                    "content": "Write fractions in words and symbols.",
                    "record_type": "exercise_item",
                },
            ],
            evidence_selection_strategy="global_rlm",
        )
    )

    assert result.run_metadata["prompt_inputs"]["evidence_selection_strategy"] == "global_rlm"
    assert len(result.session_plan["lesson_plan_objectives"]) == 2
    assert fake_lesson_plan_module.calls
    assert fake_lesson_plan_module.calls[0]["evidence_selection_strategy"] == "global_rlm"
