"""Offline student study-pack PDF renderer (owner mandate)."""

from __future__ import annotations

from app.domains.artefacts.types.post_class_review_pack.application.study_pack_pdf import (
    render_study_pack_pdf,
)


def _manifest() -> dict:
    return {
        "subject": "Mathematics",
        "grade": "JSS1",
        "term": "Third Term",
        "week": 1,
        "topic": "Plane Shapes",
        "subtopic": "Area of regular plane shapes",
        "lesson_plan_objectives": [
            {"lesson_objective_id": "lop01", "objective_text": "Find the area of a rectangle"},
            {"lesson_objective_id": "lop02", "objective_text": "Find the area of a triangle"},
        ],
        "steps": [
            {
                "step_id": "s1",
                "title": "Area of a rectangle",
                "status": "core",
                "blocks": [
                    {"id": "e1", "type": "explanation", "content": "Area = length x width."},
                    {
                        "id": "w1",
                        "type": "worked_example",
                        "problem": "Area of a 3x4 rectangle",
                        "steps": [{"label": "Step 1", "content": "3 x 4 = 12"}],
                        "final_answer": "12 square units",
                    },
                    {
                        "id": "p1",
                        "type": "practice",
                        "question": "Find the area of a 5x6 rectangle.",
                        "answer": "30 square units",
                        "hints": ["Multiply length by width"],
                    },
                ],
            },
            {"step_id": "s2", "title": "Mastered", "status": "skip", "blocks": []},
        ],
    }


def test_renders_valid_pdf_bytes():
    pdf = render_study_pack_pdf(_manifest())
    assert isinstance(pdf, bytes)
    assert pdf[:5] == b"%PDF-"  # valid PDF header
    assert len(pdf) > 1000  # non-trivial content


def test_handles_empty_manifest_gracefully():
    pdf = render_study_pack_pdf({"subtopic": "Empty", "steps": []})
    assert pdf[:5] == b"%PDF-"
