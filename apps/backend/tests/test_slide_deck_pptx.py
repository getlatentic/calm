"""A stored slide deck becomes a PowerPoint file with its words, its notes and its drawing."""

from __future__ import annotations

import io

import pytest
from pptx import Presentation

from app.domains.content.infrastructure.slide_deck_pptx import build_pptx, deck_slides
from app.shared.json_types import JsonObject
from app.shared.tikz_svg import tikz_available

FIGURE = r"\begin{tikzpicture}\draw (0,0) rectangle (3,1);\end{tikzpicture}"

DECK: JsonObject = {
    "content_type": "slide-deck",
    "sections": [
        {
            "label": "Recall",
            "unit_id": "intro",
            "part": {
                "slides": [
                    {
                        "title": "Learning goal",
                        "points": [{"point": "Estimate a distance from steps"}],
                        "speaker_notes": "**Ask:** why estimate?\n- Listen\n- Note answers",
                    }
                ]
            },
        },
        {
            "label": "Core",
            "unit_id": "core1",
            "part": {
                "slides": [
                    {
                        "title": "Worked example",
                        "points": [
                            {"point": r"$60\text{ cm} \times 8{,}000 = 480{,}000\text{ cm}$"},
                            {"point": r"$480{,}000 \div 100 = 4{,}800$ m"},
                        ],
                        "figure": FIGURE,
                        "speaker_notes": r"Say: $60 \times 8{,}000$.",
                    },
                    {"title": "Question", "points": [], "speaker_notes": "Ask it."},
                ]
            },
        },
    ],
}


def test_a_deck_with_a_cover_starts_with_it_and_the_objectives_are_its_notes() -> None:
    covered = {
        **DECK,
        "cover": {
            "title": "Estimating distances",
            "subtitle": "Mathematics · JSS1",
            "objectives": ["Estimate a distance from steps", "Convert cm to km"],
        },
    }

    cover = deck_slides(covered)[0]
    slide = list(_opened(covered).slides)[0]

    assert (cover.title, cover.points) == ("Estimating distances", ["Mathematics · JSS1"])
    assert slide.notes_slide.notes_text_frame.text == (
        "Objectives:\n• Estimate a distance from steps\n• Convert cm to km"
    )
    assert len(deck_slides(covered)) == len(deck_slides(DECK)) + 1


def test_the_slides_of_a_deck_are_read_step_after_step() -> None:
    slides = deck_slides(DECK)

    assert [slide.title for slide in slides] == ["Learning goal", "Worked example", "Question"]
    assert slides[1].figure == FIGURE and slides[0].figure is None
    assert slides[2].points == []


def _opened(deck: JsonObject):  # noqa: ANN202
    return Presentation(io.BytesIO(build_pptx(deck_slides(deck))))


def test_each_slide_has_its_title_its_points_and_its_notes_as_text() -> None:
    deck = _opened(DECK)

    slides = list(deck.slides)
    assert len(slides) == 3
    assert slides[0].shapes.title.text == "Learning goal"
    assert slides[1].placeholders[1].text_frame.text.splitlines() == [
        "60 cm × 8,000 = 480,000 cm",
        "480,000 ÷ 100 = 4,800 m",
    ]
    assert (
        slides[0].notes_slide.notes_text_frame.text
        == "Ask: why estimate?\n• Listen\n• Note answers"
    )
    assert slides[1].notes_slide.notes_text_frame.text.startswith("Say: 60 × 8,000")


def test_a_slide_without_points_has_no_empty_body_box() -> None:
    slide = list(_opened(DECK).slides)[2]

    assert [shape.name for shape in slide.shapes] == [slide.shapes.title.name]


@pytest.mark.skipif(not tikz_available(), reason="TeX and dvisvgm are not installed")
def test_a_drawing_is_placed_as_a_picture_beside_the_points() -> None:
    slide = list(_opened(DECK).slides)[1]

    pictures = [shape for shape in slide.shapes if shape.shape_type == 13]
    assert len(pictures) == 1
    assert pictures[0].left > slide.placeholders[1].left + slide.placeholders[1].width


def test_a_drawing_that_cannot_be_placed_leaves_a_line_in_the_notes(monkeypatch) -> None:  # noqa: ANN001
    monkeypatch.setattr(
        "app.domains.content.infrastructure.slide_deck_pptx.tikz_to_svg", lambda _: None
    )

    slide = list(_opened(DECK).slides)[1]

    assert "could not be placed" in slide.notes_slide.notes_text_frame.text
    assert not [s for s in slide.shapes if s.shape_type == 13]
