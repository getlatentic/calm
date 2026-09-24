"""What a returned rating document holds beyond its scores: its dates, comments and objectives.

The scores and judgements were read out into the released CSVs; three things on the documents
were not. The date the rater completed the set, the set's closing comment, and which learning
objective each scoring page was about: a Part 2 set compares only the objectives the learner
has class work for, so its "Objective 2 of 2" can be the lesson's third.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass
from typing import Any

from docx import Document

_SCORING_PAGE = re.compile(r"^Objective (\d+) of \d+ — your (scores|comparison)$")
_OBJECTIVE = "Learning objective. "
_DATE = re.compile(r"^Date completed:(.*)$")
_CLOSING = "Your comments on this set"
#: Word text, including the text inside equations, which a paragraph's own text leaves out.
_TEXT = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t"
_MATH_TEXT = "{http://schemas.openxmlformats.org/officeDocument/2006/math}t"


@dataclass(frozen=True)
class ReturnedDocument:
    date_completed: str | None
    closing_comment: str | None
    #: Each scoring page's objective, as the page names it, by its number in the set.
    objectives: dict[int, str]


def _date(text: str) -> str | None:
    return text.strip().strip("_").strip() or None


def _closing_comment(document: Document) -> str | None:
    for table in document.tables:
        if table.rows and table.rows[0].cells[0].text.startswith(_CLOSING):
            text = "\n".join(row.cells[0].text for row in table.rows[1:]).strip()
            return text or None
    return None


def _text(paragraph: Any) -> str:
    """The paragraph as read, equations included, with its line breaks."""
    parts = []
    for node in paragraph._p.iter():
        if node.tag in (_TEXT, _MATH_TEXT):
            parts.append(node.text or "")
        elif node.tag.endswith("}br"):
            parts.append("\n")
    return "".join(parts)


def read_document(data: bytes) -> ReturnedDocument:
    document = Document(io.BytesIO(data))
    paragraphs = [_text(paragraph) for paragraph in document.paragraphs]
    date = next((_date(m.group(1)) for p in paragraphs if (m := _DATE.match(p))), None)
    objectives: dict[int, str] = {}
    for index, text in enumerate(paragraphs):
        page = _SCORING_PAGE.match(text)
        if page is None:
            continue
        named = next(p for p in paragraphs[index + 1 :] if p.startswith(_OBJECTIVE))
        objectives[int(page.group(1))] = named.removeprefix(_OBJECTIVE).split("\n")[0].strip()
    return ReturnedDocument(date, _closing_comment(document), objectives)
