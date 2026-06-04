import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.evaluation.application.h1_worksheet_pdf import (
    _collapse_references,
    _pdf_safe,
    render_h1_packet_worksheet_pdf,
)
from app.domains.evaluation.application.service import EvaluationApplicationService
from app.main import app

client = TestClient(app)


def _sample_detail() -> dict[str, object]:
    return {
        "evaluation_packet_id": "EPK-TEST",
        "packet_code": "EPK-TEST",
        "hypothesis": "H1",
        "status": "ready",
        "lesson_title": "JSS1 Mathematics Week 3 Session 1: LCM of whole numbers",
        "lesson_subtitle": "LCM of whole numbers",
        "objectives": [
            {
                "lesson_objective_id": "obj-1",
                "objective_text": "Identify common multiples of two or more whole numbers",
            }
        ],
        "reference_sheet": {
            "subject": "Mathematics",
            "grade": "JSS1",
            "term": "First Term",
            "week": 3,
            "topic": "LCM / HCF",
            "subtopic": "LCM of whole numbers",
            "theme": "Number and Numeration",
            "curriculum_objectives": [
                "Identify common multiples of two or more whole numbers",
                "Find the LCM of whole numbers",
            ],
            "instructional_materials": ["Board", "Markers"],
            "references": [
                "Siyavula. (2023). JSS1 Mathematics. Retrieved from https://siyavula.com/resources/jss1-mathematics/very/long/reference/path"
            ],
        },
        "candidate_pack": {
            "scope": "class_level",
            "manifest": {
                "steps": [
                    {
                        "step_id": "step-1",
                        "title": "Introduction",
                        "step_kind": "core",
                        "instructional_type": "explain",
                        "estimated_minutes": 10,
                        "blocks": [
                            {
                                "type": "explanation",
                                "id": "block-1",
                                "content": (
                                    "### Explain common multiples and the LCM.\n"
                                    "Use **clear examples** and remind learners that "
                                    "\\(0\\) is not used for the least common multiple."
                                ),
                            }
                        ],
                    }
                ]
            },
        },
        "rubric": [
            {
                "criterion_id": "objective_coverage",
                "label": "Objective coverage",
                "description": (
                    "Judge how fully the review pack covers the intended lesson "
                    "objectives."
                ),
                "scale_min": 1,
                "scale_max": 5,
            }
        ],
        "existing_rating": None,
    }


def test_render_h1_packet_worksheet_pdf_contains_expected_text() -> None:
    pdf_bytes = render_h1_packet_worksheet_pdf(_sample_detail())

    assert pdf_bytes.startswith(b"%PDF")
    extracted_text = _extract_pdf_text(pdf_bytes)
    assert "Rater Worksheet to evaluate a Reading-note" in extracted_text
    assert "Expert rater worksheet" in extracted_text
    assert "Welcome, expert rater" in extracted_text
    assert "student teacher" in extracted_text
    assert "Take-home student reading note" in extracted_text
    assert "Objective" in extracted_text
    assert "coverage" in extracted_text
    assert "LCM of whole numbers" in extracted_text
    assert "<br/>" not in extracted_text
    assert "&#8203;" not in extracted_text
    assert "Hypothesis" not in extracted_text


def test_render_h1_packet_worksheet_pdf_avoids_blank_middle_pages() -> None:
    pdf_bytes = render_h1_packet_worksheet_pdf(_multi_page_detail())
    page_texts = _extract_pdf_page_texts(pdf_bytes)

    assert len(page_texts) >= 3
    assert all(text.strip() for text in page_texts)
    assert "Rating worksheet" in page_texts[-1]
    assert "Objectives in scope" in page_texts[-1]
    assert "Identify common multiples of two or more whole numbers" in page_texts[-1]


def test_download_h1_packet_worksheet_returns_pdf_attachment(monkeypatch) -> None:
    async def _fake_db():
        yield SimpleNamespace()

    async def _fake_export(self, *, db, evaluation_packet_id, rater_id):
        return b"%PDF-1.4\n%worksheet", "EPK-TEST-worksheet.pdf"

    app.dependency_overrides[get_db] = _fake_db
    monkeypatch.setattr(
        EvaluationApplicationService,
        "export_h1_packet_worksheet",
        _fake_export,
    )

    response = client.get(
        "/evaluation/h1/packets/EPK-TEST/worksheet.pdf",
        params={"rater_id": "RATER-TEST"},
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == (
        'attachment; filename="EPK-TEST-worksheet.pdf"'
    )
    assert response.content.startswith(b"%PDF")

    app.dependency_overrides.clear()


def test_pdf_safe_maps_unicode_offenders_to_renderable_ascii() -> None:
    # Superscripts/subscripts -> caret/underscore notation.
    assert _pdf_safe("10⁹") == "10^9"
    assert _pdf_safe("H₂O") == "H_2O"
    # Non-breaking hyphen, arrow, narrow no-break space -> plain ASCII.
    assert _pdf_safe("powers‑of‑ten") == "powers-of-ten"
    assert _pdf_safe("million → billion") == "million -> billion"
    assert _pdf_safe("ten million") == "ten million"
    # Exotic bracketed inline citation -> readable, separated [REF-N].
    assert _pdf_safe("down a column⟦REF-3⟧") == "down a column [REF-3]"
    # Already-clean citations and the Sources footer are left intact.
    assert _pdf_safe("a thousand (REF-1).") == "a thousand (REF-1)."
    assert _pdf_safe("Sources: REF-1, REF-2") == "Sources: REF-1, REF-2"
    # CP1252-native glyphs survive untouched; nothing maps to a missing-glyph box.
    safe = _pdf_safe("11½ days, 10×10 chart — “quote”")
    assert "½" in safe and "×" in safe and "■" not in safe


def test_render_has_no_missing_glyph_boxes_for_unicode_content() -> None:
    detail = _sample_detail()
    steps = detail["candidate_pack"]["manifest"]["steps"]  # type: ignore[index]
    steps[0]["blocks"][0]["content"] = (
        "A billion equals 10⁹. This is the powers‑of‑ten table "
        "(million → ten million → billion)⟦REF-1⟧.\n\n_Sources: REF-1_"
    )
    extracted_text = _extract_pdf_text(render_h1_packet_worksheet_pdf(detail))
    assert "■" not in extracted_text
    assert "10^9" in extracted_text
    assert "powers-of-ten" in extracted_text
    assert "[REF-1]" in extracted_text
    # The single-underscore emphasis markers should not leak as literal text.
    assert "_Sources" not in extracted_text


def test_collapse_references_dedupes_to_chapter_with_textbook_name() -> None:
    refs = [
        "Chapter 1: Numbers big and small (ch01-b029)",
        "Chapter 1: Numbers big and small (ch01-b041-i01)",
        "Chapter 1: Numbers big and small (ch01-b038)",
    ]
    assert _collapse_references(refs) == [
        f"{CONFIG.textbook_name} — Chapter 1: Numbers big and small"
    ]
    assert _collapse_references(None) == []
    assert _collapse_references([]) == []


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    if shutil.which("pdftotext") is None:
        pytest.skip("pdftotext is not available")

    with TemporaryDirectory() as tmpdir:
        pdf_path = Path(tmpdir) / "worksheet.pdf"
        text_path = Path(tmpdir) / "worksheet.txt"
        pdf_path.write_bytes(pdf_bytes)
        subprocess.run(
            ["pdftotext", str(pdf_path), str(text_path)],
            check=True,
            capture_output=True,
        )
        return text_path.read_text(encoding="utf-8")


def _extract_pdf_page_texts(pdf_bytes: bytes) -> list[str]:
    if shutil.which("pdftotext") is None or shutil.which("pdfinfo") is None:
        pytest.skip("pdftotext/pdfinfo is not available")

    with TemporaryDirectory() as tmpdir:
        pdf_path = Path(tmpdir) / "worksheet.pdf"
        pdf_path.write_bytes(pdf_bytes)
        info = subprocess.run(
            ["pdfinfo", str(pdf_path)],
            check=True,
            capture_output=True,
            text=True,
        )
        page_count = 0
        for line in info.stdout.splitlines():
            if line.startswith("Pages:"):
                page_count = int(line.split(":", maxsplit=1)[1].strip())
                break
        assert page_count > 0

        page_texts: list[str] = []
        for page_number in range(1, page_count + 1):
            text_path = Path(tmpdir) / f"page-{page_number}.txt"
            subprocess.run(
                [
                    "pdftotext",
                    "-f",
                    str(page_number),
                    "-l",
                    str(page_number),
                    str(pdf_path),
                    str(text_path),
                ],
                check=True,
                capture_output=True,
            )
            page_texts.append(text_path.read_text(encoding="utf-8"))
        return page_texts


def _multi_page_detail() -> dict[str, object]:
    detail = _sample_detail()
    detail["candidate_pack"] = {
        "scope": "class_level",
        "manifest": {
            "steps": [
                {
                    "step_id": f"step-{index}",
                    "title": f"Section {index}",
                    "step_kind": "core",
                    "instructional_type": "explain_example_practice",
                    "estimated_minutes": 8,
                    "blocks": [
                        {
                            "type": "explanation",
                            "id": f"ex-{index}",
                            "content": "\n".join(
                                [
                                    "### Multiple method",
                                    (
                                        "Use **long enough explanation text** to force "
                                        "the export onto several pages."
                                    ),
                                    "Write the multiples and compare them carefully.",
                                ]
                                * 8
                            ),
                        },
                        {
                            "type": "practice",
                            "id": f"pr-{index}",
                            "question": "Find the LCM of 15 and 20.",
                            "answer": "60",
                            "hints": [
                                "List a few multiples of each number.",
                                "Look for the smallest shared multiple.",
                            ],
                        },
                    ],
                }
                for index in range(1, 4)
            ]
        },
    }
    return detail
