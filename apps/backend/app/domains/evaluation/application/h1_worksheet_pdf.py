from __future__ import annotations

import re
from collections.abc import Mapping
from io import BytesIO
from typing import cast
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.shared.json_types import JsonObject


def render_h1_packet_worksheet_pdf(detail: Mapping[str, object]) -> bytes:
    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=15 * mm,
        title="Rater Worksheet to evaluate a Reading-note",
        author="Plan-to-Tutor",
        pageCompression=0,
    )
    styles = _styles()
    story = _worksheet_story(detail, styles)
    document.build(
        story,
        onFirstPage=_page_template(detail, styles),
        onLaterPages=_page_template(detail, styles),
    )
    return buffer.getvalue()


def _worksheet_story(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> list:
    reference_sheet = cast(Mapping[str, object], detail["reference_sheet"])
    candidate_pack = cast(Mapping[str, object], detail["candidate_pack"])
    manifest = cast(Mapping[str, object], candidate_pack["manifest"])

    story: list = [
        Paragraph("Rater Worksheet to evaluate a Reading-note", styles["title"]),
        Paragraph("Expert rater worksheet", styles["eyebrow"]),
        Spacer(1, 4 * mm),
        Paragraph("Welcome, expert rater", styles["heading"]),
        Paragraph(_welcome_note(detail), styles["body"]),
        Spacer(1, 4 * mm),
        _section_heading("Lesson and reading-note context", styles),
        Paragraph(_worksheet_heading(detail), styles["subheading_strong"]),
        Paragraph(_lesson_context_line(detail), styles["subheading"]),
        Spacer(1, 4 * mm),
        _reference_sheet_table(reference_sheet, styles),
        Spacer(1, 4 * mm),
        _section_heading("Lesson objectives", styles),
        _objectives_table(cast(list[JsonObject], detail["objectives"]), styles),
        Spacer(1, 5 * mm),
        _section_heading("Take-home student reading note", styles),
        Paragraph(
            (
                "Read the student teacher's take-home reading note below, then "
                "complete the scoring sheet on the next page."
            ),
            styles["body"],
        ),
        Spacer(1, 2 * mm),
    ]

    for step in cast(list[JsonObject], manifest["steps"]):
        story.extend(_step_section(step, styles))

    story.extend(
        [
            PageBreak(),
            Paragraph("Rating worksheet", styles["section"]),
            Paragraph(
                (
                    "Mark one score per criterion, then use the notes section for "
                    "strengths, concerns, and recommendations. Keep the lesson "
                    "objectives in view while scoring."
                ),
                styles["body"],
            ),
            Spacer(1, 4 * mm),
            _rating_header(detail, styles),
            Spacer(1, 4 * mm),
            Paragraph("Objectives in scope", styles["section"]),
            _objectives_table(cast(list[JsonObject], detail["objectives"]), styles),
            Spacer(1, 4 * mm),
            _rating_worksheet(detail, styles),
            Spacer(1, 4 * mm),
            _rating_notes_table(styles),
        ]
    )
    return story


def _worksheet_heading(detail: Mapping[str, object]) -> str:
    reference_sheet = cast(Mapping[str, object], detail["reference_sheet"])
    subject = _value_or_dash(reference_sheet.get("subject"))
    grade = _value_or_dash(reference_sheet.get("grade"))
    subtopic = _value_or_dash(reference_sheet.get("subtopic"))
    return f"Take-home student reading note for a {grade} {subject} class on {subtopic}"


def _lesson_context_line(detail: Mapping[str, object]) -> str:
    reference_sheet = cast(Mapping[str, object], detail["reference_sheet"])
    pieces = [
        _value_or_dash(reference_sheet.get("subject")),
        _value_or_dash(reference_sheet.get("grade")),
        _value_or_dash(reference_sheet.get("term")),
        f"Week {reference_sheet['week']}" if reference_sheet.get("week") is not None else "Week —",
        _value_or_dash(reference_sheet.get("subtopic")),
    ]
    return " · ".join(pieces)


def _welcome_note(detail: Mapping[str, object]) -> str:
    reference_sheet = cast(Mapping[str, object], detail["reference_sheet"])
    grade = _value_or_dash(reference_sheet.get("grade"))
    subject = _value_or_dash(reference_sheet.get("subject"))
    subtopic = _value_or_dash(reference_sheet.get("subtopic"))
    return (
        "This worksheet contains one new packet to review. You will evaluate a "
        f"take-home student reading note for a student in a {grade} {subject} "
        f"class who attended a lesson on {subtopic}. The reading note was "
        "prepared by a student teacher. Judge how well the material aligns with "
        "the lesson objectives, stays within lesson scope, remains factually "
        "sound, and matches the intended teaching level."
    )


def _section_heading(text: str, styles: dict[str, ParagraphStyle]) -> Paragraph:
    return Paragraph(escape(text), styles["section"])


def _reference_sheet_table(
    reference_sheet: Mapping[str, object],
    styles: dict[str, ParagraphStyle],
) -> Table:
    rows = [
        [_table_label("Subject", styles), _table_value(reference_sheet.get("subject"), styles)],
        [_table_label("Grade", styles), _table_value(reference_sheet.get("grade"), styles)],
        [_table_label("Term", styles), _table_value(reference_sheet.get("term"), styles)],
        [_table_label("Week", styles), _table_value(reference_sheet.get("week"), styles)],
        [_table_label("Subtopic", styles), _table_value(reference_sheet.get("subtopic"), styles)],
        [_table_label("Theme", styles), _table_value(reference_sheet.get("theme"), styles)],
        [
            _table_label("Curriculum objectives", styles),
            _table_value(cast(list, reference_sheet.get("curriculum_objectives", [])), styles),
        ],
        [
            _table_label("Instructional materials", styles),
            _table_value(cast(list, reference_sheet.get("instructional_materials", [])), styles),
        ],
        [
            _table_label("References", styles),
            _table_value(cast(list, reference_sheet.get("references", [])), styles),
        ],
    ]
    table = Table(rows, colWidths=[38 * mm, 138 * mm], hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#faf7f4")),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#6e6a78")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#dfd7cf")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e8e1d9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    return table


def _objectives_table(objectives: list[JsonObject], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [
            Paragraph(f"{index + 1}.", styles["body_bold"]),
            Paragraph(escape(str(objective.get("objective_text") or "—")), styles["body"]),
        ]
        for index, objective in enumerate(objectives)
    ]
    table = Table(
        rows or [[Paragraph("No objectives available.", styles["body"]), ""]],
        colWidths=[12 * mm, 164 * mm],
    )
    table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#dfd7cf")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e8e1d9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    return table


def _step_section(step: JsonObject, styles: dict[str, ParagraphStyle]) -> list:
    blocks = cast(list[JsonObject], step.get("blocks", []))
    parts: list = [
        Paragraph(
            escape(str(step.get("title") or step.get("step_id") or "Step")),
            styles["step_title"],
        ),
        Paragraph(_step_meta_line(step), styles["step_meta"]),
        HRFlowable(color=colors.HexColor("#e8e1d9"), thickness=0.6, width="100%"),
        Spacer(1, 2 * mm),
    ]
    for block in blocks:
        parts.extend(_render_block(block, styles))
    parts.extend(
        [
            Spacer(1, 2 * mm),
            HRFlowable(color=colors.HexColor("#e8e1d9"), thickness=0.6, width="100%"),
            Spacer(1, 3 * mm),
        ]
    )
    return parts


def _step_meta_line(step: Mapping[str, object]) -> str:
    pieces = [
        _value_or_dash(step.get("step_kind")),
        _value_or_dash(step.get("instructional_type")),
        f"{step.get('estimated_minutes')} min" if step.get("estimated_minutes") else "— min",
    ]
    return " · ".join(pieces)


def _render_block(block: JsonObject, styles: dict[str, ParagraphStyle]) -> list:
    block_type = str(block.get("type") or "")
    if block_type == "explanation":
        return [
            Spacer(1, 2 * mm),
            Paragraph("Explanation", styles["block_label"]),
            Paragraph(_paragraph_text(str(block.get("content") or "")), styles["body"]),
        ]
    if block_type == "worked_example":
        steps = cast(list[JsonObject], block.get("steps", []))
        return [
            Spacer(1, 2 * mm),
            Paragraph("Worked example", styles["block_label"]),
            Paragraph(
                f"<b>Problem:</b> {_paragraph_text(str(block.get('problem') or ''))}",
                styles["body"],
            ),
            Spacer(1, 1.5 * mm),
            Paragraph("<b>Steps:</b>", styles["body_bold"]),
            *[
                Paragraph(_paragraph_text(_worked_step_text(step)), styles["body"])
                for step in steps
            ],
            Spacer(1, 1.5 * mm),
            Paragraph(
                f"<b>Final answer:</b> {_paragraph_text(str(block.get('final_answer') or ''))}",
                styles["body"],
            ),
        ]
    if block_type == "practice":
        hints = cast(list, block.get("hints", []) or [])
        parts = [
            Spacer(1, 2 * mm),
            Paragraph("Practice", styles["block_label"]),
            Paragraph(
                f"<b>Question:</b> {_paragraph_text(str(block.get('question') or ''))}",
                styles["body"],
            ),
        ]
        if hints:
            parts.extend(
                [
                    Spacer(1, 1.5 * mm),
                    Paragraph("<b>Hints:</b>", styles["body_bold"]),
                    Paragraph(_bullet_text(hints), styles["body"]),
                ]
            )
        answer = str(block.get("answer") or "").strip()
        if answer:
            parts.extend(
                [
                    Spacer(1, 1.5 * mm),
                    Paragraph(f"<b>Answer:</b> {_paragraph_text(answer)}", styles["body"]),
                ]
            )
        return parts
    if block_type == "visual":
        caption = str(block.get("caption") or "").strip()
        if caption:
            return [
                Spacer(1, 2 * mm),
                Paragraph("Visual", styles["block_label"]),
                Paragraph(_paragraph_text(caption), styles["body"]),
            ]
    return []


def _worked_step_text(step: Mapping[str, object]) -> str:
    label = str(step.get("label") or "").strip()
    content = str(step.get("content") or "").strip()
    if label and content:
        return f"{label}: {content}"
    return label or content


def _rating_header(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [
            _table_label("Packet code", styles),
            _table_value(detail.get("packet_code"), styles, allow_breaks=False),
            _table_label("Date", styles),
            Paragraph("", styles["table_value"]),
        ],
        [
            _table_label("Subtopic", styles),
            _table_value(
                cast(Mapping[str, object], detail["reference_sheet"]).get("subtopic"),
                styles,
                allow_breaks=False,
            ),
            _table_label("Rater", styles),
            Paragraph("", styles["table_value"]),
        ],
    ]
    table = Table(rows, colWidths=[26 * mm, 64 * mm, 20 * mm, 70 * mm], hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#dfd7cf")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e8e1d9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("BACKGROUND", (0, 0), (-1, -1), colors.white),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#faf7f4")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#faf7f4")),
                ("LINEBELOW", (3, 0), (3, 0), 0.8, colors.HexColor("#1f1d26")),
                ("LINEBELOW", (3, 1), (3, 1), 0.8, colors.HexColor("#1f1d26")),
            ]
        )
    )
    return table


def _rating_worksheet(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> Table:
    rubric_rows = [[
        Paragraph("Criterion", styles["worksheet_header"]),
        *[
            Paragraph(label, styles["worksheet_scale_header"])
            for label in (
                "1<br/>Poor",
                "2<br/>Weak",
                "3<br/>Adequate",
                "4<br/>Strong",
                "5<br/>Excellent",
            )
        ],
    ]]
    for criterion in cast(list[JsonObject], detail["rubric"]):
        rubric_rows.append(
            [
                Paragraph(
                    (
                        f"<b>{escape(str(criterion.get('label') or ''))}</b><br/>"
                        f"{_rich_text(str(criterion.get('description') or ''))}"
                    ),
                    styles["worksheet_criterion"],
                ),
                *[
                    Paragraph("[   ]", styles["worksheet_checkbox"])
                    for _ in range(5)
                ],
            ]
        )

    table = Table(
        rubric_rows,
        colWidths=[70 * mm, 22 * mm, 22 * mm, 22 * mm, 22 * mm, 22 * mm],
        hAlign="LEFT",
        repeatRows=1,
    )
    table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#dfd7cf")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e8e1d9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ALIGN", (1, 0), (-1, -1), "CENTER"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#faf7f4")),
                ("BACKGROUND", (0, 1), (0, -1), colors.HexColor("#faf7f4")),
            ]
        )
    )
    return table


def _rating_notes_table(styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [_table_label("Strengths", styles), Paragraph("", styles["note_box"])],
        [_table_label("Concerns", styles), Paragraph("", styles["note_box"])],
        [_table_label("Recommendation", styles), Paragraph("", styles["note_box"])],
    ]
    table = Table(rows, colWidths=[36 * mm, 144 * mm], hAlign="LEFT", rowHeights=[18 * mm] * 3)
    table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#dfd7cf")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e8e1d9")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#faf7f4")),
            ]
        )
    )
    return table


def _page_template(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]):
    packet_code = str(detail.get("packet_code") or "H1")

    def _draw(canvas, doc) -> None:
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#dfd7cf"))
        canvas.line(
            doc.leftMargin,
            doc.height + doc.topMargin + 6,
            A4[0] - doc.rightMargin,
            doc.height + doc.topMargin + 6,
        )
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#6e6a78"))
        canvas.drawString(doc.leftMargin, 10 * mm, packet_code)
        canvas.drawRightString(A4[0] - doc.rightMargin, 10 * mm, f"Page {doc.page}")
        canvas.restoreState()

    return _draw


def _styles() -> dict[str, ParagraphStyle]:
    sample = getSampleStyleSheet()
    return {
        "title": ParagraphStyle(
            "H1WorksheetTitle",
            parent=sample["Title"],
            fontName="Helvetica-Bold",
            fontSize=18,
            leading=22,
            textColor=colors.HexColor("#1f1d26"),
            alignment=TA_LEFT,
            spaceAfter=2,
        ),
        "eyebrow": ParagraphStyle(
            "H1WorksheetEyebrow",
            parent=sample["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=11,
            textColor=colors.HexColor("#b85c1f"),
            uppercase=True,
            spaceAfter=0,
        ),
        "heading": ParagraphStyle(
            "H1WorksheetHeading",
            parent=sample["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=14,
            leading=17,
            textColor=colors.HexColor("#1f1d26"),
            spaceAfter=2,
        ),
        "subheading": ParagraphStyle(
            "H1WorksheetSubheading",
            parent=sample["Normal"],
            fontName="Helvetica",
            fontSize=10,
            leading=13,
            textColor=colors.HexColor("#6e6a78"),
            spaceAfter=0,
        ),
        "subheading_strong": ParagraphStyle(
            "H1WorksheetSubheadingStrong",
            parent=sample["Normal"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=14,
            textColor=colors.HexColor("#1f1d26"),
            spaceAfter=2,
        ),
        "section": ParagraphStyle(
            "H1WorksheetSection",
            parent=sample["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=14,
            textColor=colors.HexColor("#1f1d26"),
            spaceAfter=4,
        ),
        "body": ParagraphStyle(
            "H1WorksheetBody",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=12,
            textColor=colors.HexColor("#1f1d26"),
            alignment=TA_LEFT,
        ),
        "body_bold": ParagraphStyle(
            "H1WorksheetBodyBold",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=12,
            textColor=colors.HexColor("#1f1d26"),
            alignment=TA_LEFT,
        ),
        "body_small": ParagraphStyle(
            "H1WorksheetBodySmall",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.HexColor("#4b4656"),
            splitLongWords=1,
        ),
        "table_label": ParagraphStyle(
            "H1WorksheetTableLabel",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.HexColor("#6e6a78"),
        ),
        "table_value": ParagraphStyle(
            "H1WorksheetTableValue",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.HexColor("#1f1d26"),
            splitLongWords=1,
            wordWrap="CJK",
        ),
        "step_title": ParagraphStyle(
            "H1WorksheetStepTitle",
            parent=sample["Heading3"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13,
            textColor=colors.HexColor("#1f1d26"),
            spaceAfter=1,
        ),
        "step_meta": ParagraphStyle(
            "H1WorksheetStepMeta",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10,
            textColor=colors.HexColor("#6e6a78"),
            spaceAfter=2,
        ),
        "block_label": ParagraphStyle(
            "H1WorksheetBlockLabel",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10,
            textColor=colors.HexColor("#b85c1f"),
            spaceAfter=1,
        ),
        "worksheet_header": ParagraphStyle(
            "H1WorksheetHeader",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.HexColor("#1f1d26"),
        ),
        "worksheet_scale_header": ParagraphStyle(
            "H1WorksheetScaleHeader",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=9.5,
            alignment=TA_LEFT,
            textColor=colors.HexColor("#1f1d26"),
        ),
        "worksheet_criterion": ParagraphStyle(
            "H1WorksheetCriterion",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.HexColor("#1f1d26"),
        ),
        "worksheet_checkbox": ParagraphStyle(
            "H1WorksheetCheckbox",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=13,
            textColor=colors.HexColor("#1f1d26"),
            alignment=TA_LEFT,
        ),
        "note_box": ParagraphStyle(
            "H1WorksheetNoteBox",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.white,
        ),
    }


def _paragraph_text(value: str) -> str:
    text = value.strip()
    if not text:
        return "—"
    return _rich_text(_normalize_markdown(text))


def _bullet_text(items: list[object]) -> str:
    texts = [str(item).strip() for item in items if str(item).strip()]
    if not texts:
        return "—"
    return "<br/>".join(f"- {_rich_text(_normalize_markdown(text))}" for text in texts)


def _table_label(text: str, styles: dict[str, ParagraphStyle]) -> Paragraph:
    return Paragraph(escape(text), styles["table_label"])


def _table_value(
    value: object,
    styles: dict[str, ParagraphStyle],
    *,
    allow_breaks: bool = True,
) -> Paragraph:
    if isinstance(value, list):
        text = _bullet_text(value)
    else:
        text = _rich_text(_value_or_dash(value), allow_breaks=allow_breaks)
    return Paragraph(text, styles["table_value"])


def _normalize_markdown(text: str) -> str:
    normalized = text.replace("\r\n", "\n")
    normalized = re.sub(r"(?m)^#{1,6}\s*", "", normalized)
    normalized = re.sub(r"\*\*(.*?)\*\*", r"\1", normalized)
    normalized = re.sub(r"__(.*?)__", r"\1", normalized)
    normalized = re.sub(r"`([^`]*)`", r"\1", normalized)
    normalized = normalized.replace("\\(", "(").replace("\\)", ")")
    normalized = normalized.replace("\\[", "[").replace("\\]", "]")
    normalized = normalized.replace("\\*", "*")
    return normalized


def _rich_text(value: str, *, allow_breaks: bool = False) -> str:
    escaped = escape(value.strip() or "—")
    if allow_breaks:
        for token in ("/", ".", "-", "_", "?", "&", "="):
            escaped = escaped.replace(token, f"{token}\u200b")
    return escaped.replace("\n", "<br/>")


def _value_or_dash(value: object) -> str:
    if value is None:
        return "—"
    if isinstance(value, str):
        text = value.strip()
        return text or "—"
    return str(value)
