"""Offline H2 rater rating-card PDF renderer (owner mandate: rater offline version)."""

from __future__ import annotations

from app.domains.evaluation.application.h2_worksheet_pdf import render_h2_packet_worksheet_pdf


def _detail() -> dict:
    base_step = {
        "step_id": "s1",
        "title": "Area of a rectangle",
        "blocks": [{"type": "explanation", "content": "Area = length x width."}],
    }
    candidate_step = {
        "step_id": "s1",
        "title": "Area of a rectangle",
        "blocks": [{"type": "explanation", "content": "Slowly: area means the space inside."}],
    }
    return {
        "evaluation_packet_id": "EPK-1",
        "packet_code": "EPK-1",
        "lesson_title": "JSS1 Mathematics — Area",
        "objectives": [
            {"lesson_objective_id": "lop01", "objective_text": "Find the area of a rectangle"}
        ],
        "focal_learner": {
            "focal_case_type": "remediate",
            "preferences": {"language_level": "simple"},
            "objective_states": [
                {
                    "lesson_objective_id": "lop01",
                    "band": "remediate",
                    "confidence": "low",
                    "misconception_code": "area-perimeter",
                },
            ],
        },
        "base_pack": {"manifest": {"steps": [base_step]}},
        "candidate_pack": {"manifest": {"steps": [candidate_step]}},
        "sections": [
            {
                "section_id": "s1",
                "title": "Area of a rectangle",
                "lesson_objective_id": "lop01",
                "objective_text": "Find the area of a rectangle",
                "base_step": base_step,
                "candidate_step": candidate_step,
            }
        ],
        "rubric": [
            {"criterion_id": "learner_state_suitability", "label": "Learner-state suitability"},
            {"criterion_id": "scaffolding_or_didactical_appropriateness", "label": "Scaffolding"},
            {"criterion_id": "misconception_targeted_support", "label": "Misconception support"},
            {"criterion_id": "objective_preservation", "label": "Objective preservation"},
        ],
        "clarity_diagnostic": {"criterion_id": "clarity", "label": "Overall clarity (1-4)"},
    }


def test_renders_valid_h2_pdf():
    pdf = render_h2_packet_worksheet_pdf(_detail())
    assert pdf[:5] == b"%PDF-"
    assert len(pdf) > 1500


def test_handles_missing_optional_fields():
    pdf = render_h2_packet_worksheet_pdf(
        {"packet_code": "EPK-X", "sections": [], "rubric": [], "focal_learner": {}}
    )
    assert pdf[:5] == b"%PDF-"
