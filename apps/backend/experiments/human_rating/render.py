"""Markdown to a Google-Docs-ready .docx, stamped with the footer every page must carry.

pandoc does the body, by way of HTML: the packs carry the HTML the model wrote — tables,
lists, line breaks, superscripts — and read straight into docx those tags are dropped
with their structure, while an HTML round trip keeps them. TeX becomes native Word
equations, which Google Docs imports as equations, and pipe tables become tables a rater
can type into. python-docx then turns each page-break sentinel into a break before the
heading that follows it, rules the forms, and writes the footer: rater, evaluation set,
and live page fields, so "Page 3 of 7" survives whatever the document is opened in.

The leak scan is the last thing that runs before a document is written. Every token
that could de-anonymise a set — a condition, a version, a student id, a lesson code, a
candidate hash — refuses the build rather than warning about it.
"""

from __future__ import annotations

import re
import subprocess
import zipfile
from pathlib import Path

from docx import Document
from docx.enum.table import WD_ROW_HEIGHT_RULE
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm
from docx.text.paragraph import Paragraph

from .forms import COMMENTS_FIRST_CELL, FORM_FIRST_CELLS, GRID_LABEL_PREFIX

#: fancy_lists is off: a teacher's "(a) Define statistic" is an item's text, not a nested
#: lettered list.
PANDOC_FROM = "markdown+tex_math_dollars+tex_math_single_backslash+pipe_tables+raw_html-fancy_lists"
#: A paragraph of its own in the markdown; the page that follows starts on a new sheet.
PAGE_BREAK = "[[[page-break]]]"

#: Anything a rater must never read. Word-bounded where the token is short enough to
#: occur inside ordinary prose or mathematics.
FORBIDDEN: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("condition label", re.compile(r"\b[CP][0-4]\b")),
    ("student id", re.compile(r"\bstudent-\d\d\b")),
    ("lesson code", re.compile(r"\bt[23]-w\d\d\b")),
    ("internal packet id", re.compile(r"\bh[12]-l\d\d-")),
    ("candidate hash", re.compile(r"\bcand-[0-9a-f]{8}\b")),
    ("run label", re.compile(r"\b(deepseek|gpt-oss|c0c3-)\b", re.I)),
)
#: Vocabulary that would tell a rater how the material was made. Reported, not refused:
#: "model" is a word mathematics uses.
SENSITIVE_WORDS = re.compile(
    r"\b(generated|generation|LLM|language model|artificial intelligence"
    r"|personalis(ed|ation) system)\b",
    re.I,
)


class LeakError(ValueError):
    pass


def leak_scan(text: str) -> None:
    hits = [(label, m.group(0)) for label, pattern in FORBIDDEN for m in pattern.finditer(text)]
    if hits:
        shown = ", ".join(f"{label}: {token!r}" for label, token in hits[:6])
        raise LeakError(f"{len(hits)} identifying token(s) in a rater document — {shown}")


def sensitive_words(text: str) -> list[str]:
    return sorted({m.group(0) for m in SENSITIVE_WORDS.finditer(text)})


def to_docx(markdown: str, path: Path, *, rater_number: int, set_id: str) -> None:
    leak_scan(markdown)
    path.parent.mkdir(parents=True, exist_ok=True)
    html = subprocess.run(
        ["pandoc", "-f", PANDOC_FROM, "-t", "html", "--mathml"],
        input=markdown.encode("utf-8"),
        check=True,
        capture_output=True,
    ).stdout
    subprocess.run(
        ["pandoc", "-f", "html", "-t", "docx", "-o", str(path)],
        input=html,
        check=True,
        capture_output=True,
    )
    footer = f"Rater {rater_number} | {set_id} | Page "
    document = Document(str(path))
    _strip_bookmarks(document)
    _break_pages(document)
    _rule_forms(document)
    _keep_labels_with_grids(document)
    _stamp_footer(document, footer)
    document.save(str(path))
    _check_written(path, footer)


_BOOKMARK_TAGS = {qn("w:bookmarkStart"), qn("w:bookmarkEnd")}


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


def _keep_labels_with_grids(document) -> None:
    """A grid's label stays on the grid's page, never orphaned at the foot of the previous one."""
    for paragraph in document.paragraphs:
        if paragraph.text.startswith(GRID_LABEL_PREFIX):
            paragraph.paragraph_format.keep_with_next = True


def _rule_forms(document) -> None:
    """Visible cell borders on the forms raters fill in place; room to write in the box."""
    for table in document.tables:
        first = table.cell(0, 0).text.strip()
        if first not in FORM_FIRST_CELLS:
            continue
        for row in table.rows:
            row._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
        if first == COMMENTS_FIRST_CELL:
            table.rows[1].height = Cm(6)
            table.rows[1].height_rule = WD_ROW_HEIGHT_RULE.AT_LEAST
        properties = table._tbl.tblPr
        for existing in properties.findall(qn("w:tblBorders")):
            properties.remove(existing)
        borders = OxmlElement("w:tblBorders")
        for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
            line = OxmlElement(f"w:{edge}")
            line.set(qn("w:val"), "single")
            line.set(qn("w:sz"), "6")
            line.set(qn("w:space"), "0")
            line.set(qn("w:color"), "808080")
            borders.append(line)
        properties.insert_element_before(
            borders,
            "w:shd",
            "w:tblLayout",
            "w:tblCellMar",
            "w:tblLook",
            "w:tblCaption",
            "w:tblDescription",
        )


def _check_written(path: Path, footer: str) -> None:
    """The document as written, not the markdown, is what a rater opens."""
    text = docx_text(path)
    leak_scan(text)
    if footer not in text:
        raise RuntimeError(f"{path.name}: footer not stamped")
    if PAGE_BREAK in text:
        raise RuntimeError(f"{path.name}: a page-break sentinel reached the page")


def _stamp_footer(document, prefix: str) -> None:
    for section in document.sections:
        section.footer.is_linked_to_previous = False
        paragraph = section.footer.paragraphs[0]
        paragraph.text = ""
        paragraph.add_run(prefix)
        _field(paragraph.add_run(), "PAGE")
        paragraph.add_run(" of ")
        _field(paragraph.add_run(), "NUMPAGES")


def _field(run, instruction: str) -> None:
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    text = OxmlElement("w:instrText")
    text.set(qn("xml:space"), "preserve")
    text.text = instruction
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for element in (begin, text, end):
        run._r.append(element)


def docx_text(path: Path) -> str:
    """Every string in the document, body and footers, for a check that reads the artefact."""
    with zipfile.ZipFile(path) as archive:
        parts = [n for n in archive.namelist() if n.startswith("word/") and n.endswith(".xml")]
        xml = "".join(archive.read(n).decode("utf-8", "replace") for n in parts)
    return re.sub(r"\s+", " ", " ".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", xml)))
