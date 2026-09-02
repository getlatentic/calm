"""How the written document looks: page, fonts, tables, footer, breaks.

The look follows the worksheet raters have seen before — an institution band over a
serif A4 page, reference tables with a shaded label column, hairline grids, and a
footer naming the set on the left and the page on the right — so a set reads as the
next sheet in the same study, not a new instrument.
"""

from __future__ import annotations

from docx.enum.table import WD_ROW_HEIGHT_RULE
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Emu, Mm, Pt, RGBColor
from docx.text.paragraph import Paragraph

from app.config import CONFIG

from .forms import (
    BOX,
    GRID,
    GUIDE,
    KEY_VALUE,
    LEARNER,
    RUBRIC,
    STEPS,
    kind_of,
)

#: Each is a paragraph of its own in the markdown. The page after a break starts on a
#: new sheet; a rule becomes a hairline under the paragraph that precedes it.
PAGE_BREAK = "[[[page-break]]]"
RULE = "[[[rule]]]"
#: A block of one comparison, opened by its own label over a hairline. The two blocks a
#: rater weighs against each other are too long to sit in columns, so they are stacked at
#: full width and told apart by their labels.
PANEL = "**{}**"


def titled_page(title: str) -> list[str]:
    """A page of its own, opening with its title.

    Not ``section``: both documents bind that name to a pack's sections while iterating.
    """
    return [PAGE_BREAK, "", f"## {title}", ""]


FONT = "Times New Roman"
BODY = Pt(10)
SMALL = Pt(8.5)
INK = RGBColor(0x11, 0x11, 0x11)
MUTED = RGBColor(0x55, 0x55, 0x55)
RULE_GREY = "9A9A9A"
#: The instruction on a page, in the one colour nothing else in the document uses.
INSTRUCTION_RED = "C00000"
GRID_GREY = "CFCFCF"
FILL = "F2F2F2"
HEADINGS = {"Heading 1": 18, "Heading 2": 14, "Heading 3": 11.5, "Heading 4": 10.5, "Heading 5": 10}
SMALL_PRINT = (CONFIG.study_title,)
_BOOKMARK_TAGS = {qn("w:bookmarkStart"), qn("w:bookmarkEnd")}


def finish(document, footer_left: str) -> None:
    _page(document)
    _fonts(document)
    kinds = _table_kinds(document)
    _strip_bookmarks(document)
    _break_pages(document)
    _rules(document)
    _tables(document, kinds)
    _fit_tables(document)
    _small_print(document)
    _footer(document, footer_left)


def _page(document) -> None:
    for section in document.sections:
        section.page_width, section.page_height = Mm(210), Mm(297)
        section.left_margin = section.right_margin = Mm(16)
        section.top_margin = section.bottom_margin = Mm(16)


def _fonts(document) -> None:
    normal = document.styles["Normal"]
    normal.font.name, normal.font.size, normal.font.color.rgb = FONT, BODY, INK
    _all_scripts(normal)
    for name, size in HEADINGS.items():
        try:
            style = document.styles[name]
        except KeyError:
            continue
        style.font.name, style.font.size, style.font.bold = FONT, Pt(size), True
        style.font.color.rgb = INK
        _all_scripts(style)


def _all_scripts(style) -> None:
    fonts = style.element.get_or_add_rPr().find(qn("w:rFonts"))
    if fonts is not None:
        fonts.set(qn("w:eastAsia"), FONT)
        fonts.set(qn("w:cs"), FONT)


def _table_kinds(document) -> dict:
    """Which authored table each pandoc bookmark names: the bookmark sits just before it."""
    kinds = {}
    pending = None
    for element in document.element.body.iterchildren():
        if element.tag == qn("w:bookmarkStart"):
            pending = kind_of(element.get(qn("w:name")) or "") or pending
        elif element.tag == qn("w:tbl"):
            if pending:
                kinds[element] = pending
            pending = None
        elif element.tag not in _BOOKMARK_TAGS:
            pending = None
    return kinds


def _strip_bookmarks(document) -> None:
    """pandoc bookmarks every heading; Google Docs shows each as a flag a rater can see."""
    body = document.element.body
    for element in [el for el in body.iter() if el.tag in _BOOKMARK_TAGS]:
        element.getparent().remove(element)


def _break_pages(document) -> None:
    """Each sentinel paragraph becomes a page break before the paragraph that follows it."""
    for paragraph in list(document.paragraphs):
        if paragraph.text.strip() != PAGE_BREAK:
            continue
        following = paragraph._p.getnext()
        if following is None or following.tag != qn("w:p"):
            raise RuntimeError("a page break must be followed by a paragraph")
        Paragraph(following, paragraph._parent).paragraph_format.page_break_before = True
        paragraph._p.getparent().remove(paragraph._p)


def _rules(document) -> None:
    for paragraph in document.paragraphs:
        if paragraph.text.strip() != RULE:
            continue
        for run in paragraph.runs:
            run._r.getparent().remove(run._r)
        border = OxmlElement("w:bottom")
        for key, value in (("val", "single"), ("sz", "6"), ("space", "1"), ("color", RULE_GREY)):
            border.set(qn(f"w:{key}"), value)
        properties = paragraph._p.get_or_add_pPr()
        frame = OxmlElement("w:pBdr")
        frame.append(border)
        properties.append(frame)
        # The rule belongs under the line it follows, so the empty paragraph carrying it
        # is given no height of its own.
        marks = properties.find(qn("w:rPr")) or OxmlElement("w:rPr")
        size = OxmlElement("w:sz")
        size.set(qn("w:val"), "2")
        marks.append(size)
        properties.append(marks)
        paragraph.paragraph_format.space_before = Pt(0)
        paragraph.paragraph_format.space_after = Pt(5)
        previous = paragraph._p.getprevious()
        if previous is not None and previous.tag == qn("w:p"):
            Paragraph(previous, paragraph._parent).paragraph_format.space_after = Pt(1)


def _tables(document, kinds: dict) -> None:
    for table in document.tables:
        kind = kinds.get(table._tbl)
        if kind is None:
            continue
        _borders(table)
        if kind == GUIDE:
            _shade(table.cell(0, 0))
            _borders(table, colour=INSTRUCTION_RED)
            for paragraph in table.cell(0, 0).paragraphs:
                for run in paragraph.runs:
                    run.font.color.rgb = RGBColor.from_string(INSTRUCTION_RED)
            continue
        labels = [row.cells[0] for row in table.rows] if kind == KEY_VALUE else table.rows[0].cells
        for cell in labels:
            _shade(cell)
            _muted_bold(cell)
        if kind in (GRID, BOX):
            for row in table.rows:
                row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        if kind == BOX:
            table.rows[1].height = Cm(6)
            table.rows[1].height_rule = WD_ROW_HEIGHT_RULE.AT_LEAST
        if kind in (RUBRIC, LEARNER, STEPS):
            _font_size(table, SMALL)


def _fit_tables(document) -> None:
    """Tables sized against pandoc's assumed page, rescaled to the page this document has.

    pandoc fixes a table's grid before :func:`_page` widens the sheet to A4, so every
    table would otherwise sit at about four fifths of the text column.
    """
    section = document.sections[0]
    text_width = Emu(section.page_width - section.left_margin - section.right_margin)
    for table in document.tables:
        grid = table._tbl.find(qn("w:tblGrid"))
        if grid is None:
            continue
        columns = grid.findall(qn("w:gridCol"))
        total = sum(int(column.get(qn("w:w")) or 0) for column in columns)
        if not total:
            continue
        scale = text_width.twips / total
        for column in columns:
            column.set(qn("w:w"), str(round(int(column.get(qn("w:w"))) * scale)))
        for row in table.rows:
            for cell in row.cells:
                properties = cell._tc.tcPr
                width = None if properties is None else properties.find(qn("w:tcW"))
                if width is not None and width.get(qn("w:type")) == "dxa":
                    width.set(qn("w:w"), str(round(int(width.get(qn("w:w"))) * scale)))
        table.autofit = False


def _borders(table, colour: str = RULE_GREY) -> None:
    properties = table._tbl.tblPr
    for existing in properties.findall(qn("w:tblBorders")):
        properties.remove(existing)
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        line = OxmlElement(f"w:{edge}")
        outer = edge in ("top", "left", "bottom", "right")
        for key, value in (
            ("val", "single"),
            ("sz", "6" if outer else "4"),
            ("space", "0"),
            ("color", colour if outer else GRID_GREY),
        ):
            line.set(qn(f"w:{key}"), value)
        borders.append(line)
    properties.insert_element_before(
        borders, "w:shd", "w:tblLayout", "w:tblCellMar", "w:tblLook", "w:tblCaption"
    )


def _shade(cell) -> None:
    shading = OxmlElement("w:shd")
    for key, value in (("val", "clear"), ("color", "auto"), ("fill", FILL)):
        shading.set(qn(f"w:{key}"), value)
    cell._tc.get_or_add_tcPr().append(shading)


def _muted_bold(cell) -> None:
    for paragraph in cell.paragraphs:
        for run in paragraph.runs:
            run.font.bold = True
            run.font.color.rgb = MUTED


def _font_size(table, size) -> None:
    for row in table.rows:
        for cell in row.cells:
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    run.font.size = size


def _small_print(document) -> None:
    for paragraph in document.paragraphs:
        if paragraph.text.strip() in SMALL_PRINT:
            for run in paragraph.runs:
                run.font.size = Pt(9)
                run.font.color.rgb = MUTED


def _footer(document, left: str) -> None:
    for section in document.sections:
        section.footer.is_linked_to_previous = False
        paragraph = section.footer.paragraphs[0]
        paragraph.text = ""
        width = section.page_width - section.left_margin - section.right_margin
        paragraph.paragraph_format.tab_stops.add_tab_stop(width, WD_TAB_ALIGNMENT.RIGHT)
        runs = [paragraph.add_run(left), paragraph.add_run("\tPage ")]
        runs.append(_field(paragraph.add_run(), "PAGE"))
        runs.append(paragraph.add_run(" of "))
        runs.append(_field(paragraph.add_run(), "NUMPAGES"))
        for run in runs:
            run.font.size = Pt(8)
            run.font.color.rgb = MUTED


def _field(run, instruction: str):
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    text = OxmlElement("w:instrText")
    text.set(qn("xml:space"), "preserve")
    text.text = instruction
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for element in (begin, text, end):
        run._r.append(element)
    return run
