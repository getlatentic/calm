"""A slide deck as a PowerPoint file: one slide for each slide of the deck, notes included.

Points and notes keep their words as editable text, with the maths written in symbols
(``60 cm × 8,315 steps``). A drawing is compiled from its TikZ and placed as a picture.
"""

from __future__ import annotations

import io
import logging
import re
from dataclasses import dataclass

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.presentation import Presentation as PresentationFile
from pptx.slide import Slide as PptxSlide
from pptx.util import Emu, Inches, Pt

from app.shared.json_types import JsonObject, JsonValue
from app.shared.latex_plain import plain_maths
from app.shared.native_libs import ensure_native_lib_path
from app.shared.tikz_svg import tikz_to_svg

logger = logging.getLogger(__name__)

_SLIDE_WIDTH, _SLIDE_HEIGHT = Inches(13.333), Inches(7.5)
_MARGIN = Inches(0.6)
_TITLE_TOP, _TITLE_HEIGHT = Inches(0.4), Inches(1.2)
_BODY_TOP, _BODY_HEIGHT = Inches(1.8), Inches(5.0)
#: With a drawing the points take the left part and the drawing the right.
_BODY_WIDTH_WITH_FIGURE = Inches(6.6)
_FIGURE_LEFT = Inches(7.5)
_FIGURE_BOX = (Inches(5.2), _BODY_HEIGHT)
_FIGURE_PIXELS = 1600
_TITLE_SIZE, _POINT_SIZE = Pt(36), Pt(28)
_INK = RGBColor(0x1F, 0x29, 0x37)
_MARKDOWN_MARKS = re.compile(r"\*\*|__|`|^#{1,6}\s*", re.MULTILINE)
_LIST_MARK = re.compile(r"^\s*[-*]\s+", re.MULTILINE)
_DRAWING_MISSING = (
    "(A drawing belongs on this slide but could not be placed here: see it in the app.)"
)


@dataclass(frozen=True)
class DeckSlide:
    title: str
    points: list[str]
    figure: str | None
    notes: str


def _rows(value: JsonValue | None) -> list[JsonObject]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


def _text(value: JsonValue | None) -> str:
    return value.strip() if isinstance(value, str) else ""


def _cover(content: JsonObject) -> DeckSlide | None:
    """The deck's cover slide, which the app set when it saved the deck; older decks have none."""
    cover = content.get("cover")
    if not isinstance(cover, dict) or not (title := _text(cover.get("title"))):
        return None
    subtitle = _text(cover.get("subtitle"))
    objectives = [o for item in cover.get("objectives") or [] if (o := _text(item))]
    notes = "\n".join(["Objectives:", *(f"- {objective}" for objective in objectives)])
    return DeckSlide(title, [subtitle] if subtitle else [], None, notes if objectives else "")


def deck_slides(content: JsonObject) -> list[DeckSlide]:
    """The cover, then every slide of a stored deck in the order shown, step after step."""
    cover = _cover(content)
    return [
        *([cover] if cover else []),
        *(
            DeckSlide(
                title=_text(slide.get("title")),
                points=[
                    p for entry in _rows(slide.get("points")) if (p := _text(entry.get("point")))
                ],
                figure=_text(slide.get("figure")) or None,
                notes=_text(slide.get("speaker_notes")),
            )
            for section in _rows(content.get("sections"))
            for slide in _rows(_part(section).get("slides"))
        ),
    ]


def _part(section: JsonObject) -> JsonObject:
    part = section.get("part")
    return part if isinstance(part, dict) else {}


def _spoken(markdown: str) -> str:
    """Notes as plain text: the markdown marks and the maths markup taken out."""
    return plain_maths(_LIST_MARK.sub("• ", _MARKDOWN_MARKS.sub("", markdown)))


def _figure_png(source: str) -> bytes | None:
    """The drawing as a picture, or ``None`` where it cannot be drawn here."""
    svg = tikz_to_svg(source)
    if svg is None:
        return None
    ensure_native_lib_path()
    import cairosvg  # noqa: PLC0415  # needs the native libraries path set first

    try:
        png: bytes = cairosvg.svg2png(
            bytestring=svg.encode("utf-8"), output_width=_FIGURE_PIXELS, background_color="white"
        )
    except Exception:  # noqa: BLE001  # cairosvg raises many types; the slide keeps its words
        logger.warning("a slide's drawing could not be turned into a picture")
        return None
    return png


def _place_picture(slide: PptxSlide, png: bytes) -> None:
    picture = slide.shapes.add_picture(io.BytesIO(png), _FIGURE_LEFT, _BODY_TOP)
    width_box, height_box = _FIGURE_BOX
    scale = min(width_box / picture.width, height_box / picture.height)
    picture.width, picture.height = (
        Emu(int(picture.width * scale)),
        Emu(int(picture.height * scale)),
    )
    picture.top = Emu(_BODY_TOP + (height_box - picture.height) // 2)


def _write_points(slide: PptxSlide, points: list[str], width: int) -> None:
    body = slide.placeholders[1]
    body.left, body.top, body.width, body.height = _MARGIN, _BODY_TOP, width, _BODY_HEIGHT
    frame = body.text_frame
    frame.word_wrap = True
    for index, point in enumerate(points):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.text = plain_maths(point)
        paragraph.font.size = _POINT_SIZE
        paragraph.font.color.rgb = _INK
        paragraph.space_after = Pt(12)
    if not points:
        body._element.getparent().remove(body._element)


def _add_slide(deck: PresentationFile, content: DeckSlide) -> None:
    slide = deck.slides.add_slide(deck.slide_layouts[1])
    title = slide.shapes.title
    if title is not None:
        title.left, title.top = _MARGIN, _TITLE_TOP
        title.width, title.height = _SLIDE_WIDTH - 2 * _MARGIN, _TITLE_HEIGHT
        title.text = plain_maths(content.title)
        heading = title.text_frame.paragraphs[0]
        heading.alignment = PP_ALIGN.LEFT
        heading.font.size, heading.font.bold, heading.font.color.rgb = _TITLE_SIZE, True, _INK
    png = _figure_png(content.figure) if content.figure else None
    full_width = _SLIDE_WIDTH - 2 * _MARGIN
    _write_points(slide, content.points, _BODY_WIDTH_WITH_FIGURE if png else full_width)
    notes = _spoken(content.notes)
    if content.figure and png is None:
        notes = f"{notes}\n\n{_DRAWING_MISSING}".strip()
    if png is not None:
        _place_picture(slide, png)
    slide.notes_slide.notes_text_frame.text = notes


def build_pptx(slides: list[DeckSlide]) -> bytes:
    """The deck as the bytes of a ``.pptx`` file, in 16:9."""
    deck = Presentation()
    deck.slide_width, deck.slide_height = _SLIDE_WIDTH, _SLIDE_HEIGHT
    for slide in slides:
        _add_slide(deck, slide)
    out = io.BytesIO()
    deck.save(out)
    return out.getvalue()
