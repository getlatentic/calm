"""A slide deck as a PowerPoint file: one slide for each slide of the deck, notes included.

Points and notes keep their words as editable text, with the maths written in symbols
(``60 cm × 8,315 steps``). A drawing is compiled from its TikZ and placed as a picture.
"""

from __future__ import annotations

import io
import logging
import math
import re
from dataclasses import dataclass

from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.presentation import Presentation as PresentationFile
from pptx.slide import Slide as PptxSlide
from pptx.text.text import _Paragraph
from pptx.util import Emu, Inches, Length, Pt

from app.shared.json_types import JsonObject, JsonValue
from app.shared.latex_plain import plain_maths
from app.shared.native_libs import ensure_native_lib_path
from app.shared.tikz_svg import tikz_to_svg

logger = logging.getLogger(__name__)

_SLIDE_WIDTH, _SLIDE_HEIGHT = Inches(13.333), Inches(7.5)
_MARGIN = Inches(0.9)
_TITLE_TOP, _TITLE_HEIGHT = Inches(0.35), Inches(1.0)
_BODY_TOP, _BODY_HEIGHT = Inches(1.5), Inches(5.7)
#: A drawing at least twice as wide as it is tall, such as a number line, takes the full width
#: below the points. Any other drawing takes the right part, beside the points.
_WIDE_RATIO = 2
_FULL_WIDTH = Emu(_SLIDE_WIDTH - 2 * _MARGIN)
#: What a wide drawing may take under the points: what they leave of the body, within these.
_WIDE_FIGURE_MIN, _WIDE_FIGURE_MAX = Inches(1.3), Inches(2.9)
_BODY_WIDTH_BESIDE_FIGURE = Inches(6.6)
_FIGURE_LEFT = Inches(7.7)
_FIGURE_BOX = (Inches(5.0), _BODY_HEIGHT)
_COVER_TITLE_TOP, _COVER_TITLE_HEIGHT = Inches(1.6), Inches(1.5)
#: The cover title takes the largest of these sizes, in points, at which it fits its box.
_COVER_SIZES = (60, 54, 48, 44, 40)
_COVER_SUBTITLE_TOP, _COVER_LINE_SIZE = Inches(3.1), Pt(36)
_COVER_OBJECTIVES_TOP = Inches(4.6)
_ACCENT_BAR = Inches(0.28)
#: The body text takes the largest of these sizes, in points, at which the slide's text fits.
_POINT_SIZES = (48, 44, 40, 36, 32, 28, 24)
_EMU_PER_POINT = 12700
_CHARACTER_WIDTH, _LINE_HEIGHT, _POINT_GAP, _TEXT_INSET = 0.42, 1.2, 12, 20
#: Text is sized to fill this share of its box, so a font wider than the estimate still fits.
_FIT = 0.9
_FIGURE_PIXELS = 1600
#: A title takes the largest of these sizes, in points, at which it stays on one line.
_TITLE_SIZES = (40, 36, 32, 28)
#: A bold character is this wide, in ems; wider than body text.
_BOLD_CHARACTER_WIDTH = 0.52
_INK = RGBColor(0x1F, 0x29, 0x37)
_ACCENT = RGBColor(0xA8, 0x48, 0x1A)
_ON_ACCENT = RGBColor(0xFF, 0xFF, 0xFF)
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
    #: A cover slide shows the lesson's objectives under its title and subtitle.
    objectives: tuple[str, ...] = ()
    cover: bool = False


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
    listed = cover.get("objectives")
    objectives = (
        tuple(o for item in listed or [] if (o := _text(item))) if isinstance(listed, list) else ()
    )
    return DeckSlide(title, [subtitle] if subtitle else [], None, "", objectives, cover=True)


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


def _is_wide(png: bytes) -> bool:
    width, height = Image.open(io.BytesIO(png)).size
    return width >= _WIDE_RATIO * height


def _place_picture(
    slide: PptxSlide, png: bytes, left: Length, top: Length, box: tuple[Length, Length]
) -> None:
    """The picture as large as the box allows, centred in it."""
    picture = slide.shapes.add_picture(io.BytesIO(png), left, top)
    width_box, height_box = box
    scale = min(width_box / picture.width, height_box / picture.height)
    picture.width, picture.height = (
        Emu(int(picture.width * scale)),
        Emu(int(picture.height * scale)),
    )
    picture.left = Emu(left + (width_box - picture.width) // 2)
    picture.top = Emu(top + (height_box - picture.height) // 2)


def _text_height(points: list[str], width: Length, size: int) -> float:
    """The height, in points, that the points take at ``size`` in a box of ``width``."""
    usable_width = width / _EMU_PER_POINT - _TEXT_INSET
    per_line = max(1, int(usable_width / (_CHARACTER_WIDTH * size)))
    lines = sum(max(1, math.ceil(len(plain_maths(point)) / per_line)) for point in points)
    return lines * size * _LINE_HEIGHT + len(points) * _POINT_GAP


def _point_size(points: list[str], width: Length, height: Length) -> Length:
    """The largest size at which the points fit their box: a sparse slide reads large."""
    for size in _POINT_SIZES:
        if _text_height(points, width, size) <= _FIT * height / _EMU_PER_POINT:
            return Pt(size)
    return Pt(_POINT_SIZES[-1])


def _style(paragraph: _Paragraph, size: Length, colour: RGBColor, bold: bool | None = None) -> None:
    """Size, colour and weight set on the runs, which a slide program honours."""
    for run in paragraph.runs:
        run.font.size, run.font.color.rgb = size, colour
        if bold is not None:
            run.font.bold = bold


def _title_size(text: str) -> Length:
    """The largest size at which the title fits on one line, so it never runs into the points."""
    usable = _FULL_WIDTH / _EMU_PER_POINT - _TEXT_INSET
    shown = len(plain_maths(text))
    for size in _TITLE_SIZES:
        if shown * _BOLD_CHARACTER_WIDTH * size <= usable:
            return Pt(size)
    return Pt(_TITLE_SIZES[-1])


def _cover_title_size(text: str) -> Length:
    """The largest size at which the cover title, over as many lines as it needs, fits its box."""
    usable = _FULL_WIDTH / _EMU_PER_POINT - _TEXT_INSET
    shown = len(plain_maths(text))
    for size in _COVER_SIZES:
        lines = math.ceil(shown * _BOLD_CHARACTER_WIDTH * size / usable)
        if lines * size * _LINE_HEIGHT <= _COVER_TITLE_HEIGHT / _EMU_PER_POINT:
            return Pt(size)
    return Pt(_COVER_SIZES[-1])


def _write_points(slide: PptxSlide, points: list[str], width: Length, height: Length) -> None:
    body = slide.placeholders[1]
    body.left, body.top, body.width, body.height = _MARGIN, _BODY_TOP, width, height
    frame = body.text_frame
    frame.word_wrap = True
    frame.auto_size = MSO_AUTO_SIZE.NONE
    size = _point_size(points, width, height)
    for index, point in enumerate(points):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.text = plain_maths(point)
        _style(paragraph, size, _INK)
        paragraph.space_after = Pt(_POINT_GAP)
    if not points:
        body._element.getparent().remove(body._element)


def _write_title(
    slide: PptxSlide, text: str, top: Length, size: Length, height: Length, colour: RGBColor = _INK
) -> None:
    title = slide.shapes.title
    if title is None:
        return
    title.left, title.top = _MARGIN, top
    title.width, title.height = Emu(_SLIDE_WIDTH - 2 * _MARGIN), height
    title.text = plain_maths(text)
    title.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    heading = title.text_frame.paragraphs[0]
    heading.alignment = PP_ALIGN.LEFT
    _style(heading, size, colour, bold=True)


def _accent_bar(slide: PptxSlide) -> None:
    """The deck's one mark: a band down the left edge of every content slide."""
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(0), Emu(0), _ACCENT_BAR, _SLIDE_HEIGHT)
    bar.fill.solid()
    bar.fill.fore_color.rgb = _ACCENT
    bar.line.fill.background()


def _add_cover(deck: PresentationFile, content: DeckSlide) -> None:
    """The title slide: the lesson's title, its subject line, and what the class will learn."""
    slide = deck.slides.add_slide(deck.slide_layouts[0])
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = _ACCENT
    _write_title(
        slide,
        content.title,
        _COVER_TITLE_TOP,
        _cover_title_size(content.title),
        _COVER_TITLE_HEIGHT,
        _ON_ACCENT,
    )
    subtitle = slide.placeholders[1]
    subtitle.left, subtitle.top = _MARGIN, _COVER_SUBTITLE_TOP
    subtitle.width, subtitle.height = Emu(_SLIDE_WIDTH - 2 * _MARGIN), Inches(0.9)
    subtitle.text_frame.text = " ".join(content.points)
    line = subtitle.text_frame.paragraphs[0]
    line.alignment = PP_ALIGN.LEFT
    _style(line, _COVER_LINE_SIZE, _ON_ACCENT)
    if content.objectives:
        box = slide.shapes.add_textbox(
            _MARGIN, _COVER_OBJECTIVES_TOP, Emu(_SLIDE_WIDTH - 2 * _MARGIN), Inches(2.2)
        )
        box.text_frame.word_wrap = True
        for index, objective in enumerate(content.objectives):
            paragraph = (
                box.text_frame.paragraphs[0] if index == 0 else box.text_frame.add_paragraph()
            )
            paragraph.text = plain_maths(objective)
            _style(paragraph, Pt(30), _ON_ACCENT)


def _add_slide(deck: PresentationFile, content: DeckSlide) -> None:
    if content.cover:
        _add_cover(deck, content)
        return
    slide = deck.slides.add_slide(deck.slide_layouts[1])
    _accent_bar(slide)
    _write_title(slide, content.title, _TITLE_TOP, _title_size(content.title), _TITLE_HEIGHT)
    png = _figure_png(content.figure) if content.figure else None
    if png is not None and _is_wide(png):
        needed = Emu(
            int(_text_height(content.points, _FULL_WIDTH, _POINT_SIZES[-1]) * _EMU_PER_POINT)
        )
        figure_height = Emu(min(_WIDE_FIGURE_MAX, max(_WIDE_FIGURE_MIN, _BODY_HEIGHT - needed)))
        points_height = Emu(_BODY_HEIGHT - figure_height)
        _write_points(slide, content.points, _FULL_WIDTH, points_height)
        _place_picture(
            slide, png, _MARGIN, Emu(_BODY_TOP + points_height), (_FULL_WIDTH, figure_height)
        )
    elif png is not None:
        _write_points(slide, content.points, _BODY_WIDTH_BESIDE_FIGURE, _BODY_HEIGHT)
        _place_picture(slide, png, _FIGURE_LEFT, _BODY_TOP, _FIGURE_BOX)
    else:
        _write_points(slide, content.points, _FULL_WIDTH, _BODY_HEIGHT)
    notes = _spoken(content.notes)
    if content.figure and png is None:
        notes = f"{notes}\n\n{_DRAWING_MISSING}".strip()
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
