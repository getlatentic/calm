"""Offline H2 rater rating-card PDF (owner mandate: rater offline version).

Renders an H2 evaluation-packet detail into a self-contained worksheet: the
learner-state card, then per objective the approved base section beside the
personalised candidate section, followed by the section-level rating card (the
H2 rubric, scored 1-4 per criterion per section) + a clarity diagnostic + notes.
Mirrors the H1 worksheet PDF; shares its visual language.
"""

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
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.shared.json_types import JsonObject


def render_h2_packet_worksheet_pdf(detail: Mapping[str, object]) -> bytes:
    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=15 * mm,
        title="Rater Worksheet — personalised study pack",
        author="Plan-to-Tutor",
        pageCompression=0,
    )
    styles = _styles()
    story = _worksheet_story(detail, styles)
    footer = _page_template(detail, styles)
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()


def _worksheet_story(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> list:
    story: list = [
        Paragraph("Rater Worksheet — personalised study pack", styles["title"]),
        Paragraph("Expert rater worksheet · learner-state fit", styles["eyebrow"]),
        Spacer(1, 4 * mm),
        Paragraph(_welcome_note(), styles["body"]),
        Spacer(1, 4 * mm),
        _section_heading("Focal learner", styles),
        _learner_state_table(_mapping(detail.get("focal_learner")), styles),
        Spacer(1, 4 * mm),
        _section_heading("Lesson objectives", styles),
        _objectives_table(cast(list[JsonObject], detail.get("objectives") or []), styles),
        Spacer(1, 5 * mm),
        _section_heading("Base section vs personalised section", styles),
        Paragraph(
            (
                "For each objective, compare the approved base section (left) with "
                "the personalised candidate section (right). Then score the candidate "
                "on the rating card."
            ),
            styles["body"],
        ),
        Spacer(1, 2 * mm),
    ]
    for index, section in enumerate(cast(list[JsonObject], detail.get("sections") or []), start=1):
        story.extend(_section_comparison(section, index, styles))

    story.extend(
        [
            PageBreak(),
            Paragraph("Rating card", styles["section"]),
            Paragraph(
                (
                    "Score the personalised candidate against each criterion (1 = poor, "
                    "4 = strong), once per objective section, then add a clarity rating "
                    "and notes."
                ),
                styles["body"],
            ),
            Spacer(1, 4 * mm),
            _rating_header(detail, styles),
            Spacer(1, 4 * mm),
            _rating_card(detail, styles),
            Spacer(1, 4 * mm),
            _clarity_table(detail, styles),
            Spacer(1, 4 * mm),
            _notes_table(styles),
        ]
    )
    return story


def _welcome_note() -> str:
    return (
        "This worksheet contains one personalised study pack to review. You will "
        "judge how well the personalised candidate fits the focal learner's "
        "objective-indexed state (band, confidence, perceived difficulty, "
        "misconception) while preserving the approved lesson objectives and scope."
    )


def _learner_state_table(card: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [_label("Focal case", styles), _value(card.get("focal_case_type"), styles)],
        [_label("Curriculum profile", styles), _value(card.get("curriculum_profile"), styles)],
        [_label("Preferences", styles), _value(card.get("preferences"), styles)],
        [
            _label("Objective states", styles),
            _objective_states_value(card.get("objective_states"), styles),
        ],
    ]
    return _kv_table(rows, styles)


def _objective_states_value(value: object, styles: dict[str, ParagraphStyle]) -> Paragraph:
    if not isinstance(value, list) or not value:
        return Paragraph("—", styles["table_value"])
    lines: list[str] = []
    for state in value:
        if not isinstance(state, Mapping):
            continue
        oid = _value_or_dash(state.get("lesson_objective_id"))
        band = _value_or_dash(state.get("band") or state.get("status"))
        extras = [
            f"confidence {state['confidence']}" if state.get("confidence") else "",
            f"difficulty {state['perceived_difficulty']}"
            if state.get("perceived_difficulty")
            else "",
            f"misconception {state['misconception_code']}"
            if state.get("misconception_code")
            else "",
        ]
        suffix = ", ".join(part for part in extras if part)
        lines.append(
            f"- {escape(oid)}: <b>{escape(band)}</b>" + (f" ({escape(suffix)})" if suffix else "")
        )
    return Paragraph("<br/>".join(lines) or "—", styles["table_value"])


def _objectives_table(objectives: list[JsonObject], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [
            Paragraph(f"{index + 1}.", styles["body_bold"]),
            Paragraph(escape(str(obj.get("objective_text") or "—")), styles["body"]),
        ]
        for index, obj in enumerate(objectives)
    ]
    table = Table(
        rows or [[Paragraph("—", styles["body"]), Paragraph("No objectives.", styles["body"])]],
        colWidths=[12 * mm, 164 * mm],
    )
    table.setStyle(_grid_style())
    return table


def _section_comparison(section: JsonObject, index: int, styles: dict[str, ParagraphStyle]) -> list:
    title = str(section.get("title") or section.get("section_id") or f"Section {index}")
    objective = str(section.get("objective_text") or section.get("lesson_objective_id") or "—")
    base_text = _blocks_text(_mapping(section.get("base_step")).get("blocks"))
    candidate_text = _blocks_text(_mapping(section.get("candidate_step")).get("blocks"))
    compare = Table(
        [
            [
                Paragraph("Base section", styles["block_label"]),
                Paragraph("Personalised", styles["block_label"]),
            ],
            [
                Paragraph(base_text, styles["body_small"]),
                Paragraph(candidate_text, styles["body_small"]),
            ],
        ],
        colWidths=[88 * mm, 88 * mm],
    )
    compare.setStyle(_grid_style())
    return [
        KeepTogether(
            [
                Paragraph(f"{index}. {escape(title)}", styles["step_title"]),
                Paragraph(f"Objective: {escape(objective)}", styles["step_meta"]),
                HRFlowable(color=colors.HexColor("#e8e1d9"), thickness=0.6, width="100%"),
                Spacer(1, 2 * mm),
            ]
        ),
        compare,
        Spacer(1, 4 * mm),
    ]


def _blocks_text(blocks: object) -> str:
    if not isinstance(blocks, list):
        return "—"
    parts: list[str] = []
    for block in blocks:
        if not isinstance(block, Mapping):
            continue
        block_type = str(block.get("type") or "")
        if block_type == "explanation":
            parts.append(f"<b>Explanation.</b> {_text(str(block.get('content') or ''))}")
        elif block_type == "worked_example":
            steps = "; ".join(
                str(step.get("content") or "")
                for step in block.get("steps") or []
                if isinstance(step, Mapping)
            )
            parts.append(
                f"<b>Worked example.</b> {_text(str(block.get('problem') or ''))} "
                f"{_text(steps)} = {_text(str(block.get('final_answer') or ''))}"
            )
        elif block_type == "practice":
            parts.append(
                f"<b>Practice.</b> {_text(str(block.get('question') or ''))} "
                f"(ans: {_text(str(block.get('answer') or ''))})"
            )
    return "<br/><br/>".join(parts) or "—"


def _rating_header(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [
            _label("Packet code", styles),
            _value(detail.get("packet_code"), styles),
            _label("Date", styles),
            Paragraph("", styles["table_value"]),
        ],
        [
            _label("Lesson", styles),
            _value(detail.get("lesson_title"), styles),
            _label("Rater", styles),
            Paragraph("", styles["table_value"]),
        ],
    ]
    table = Table(rows, colWidths=[26 * mm, 64 * mm, 20 * mm, 70 * mm], hAlign="LEFT")
    table.setStyle(_grid_style())
    return table


def _rating_card(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> Table:
    rubric = cast(list[JsonObject], detail.get("rubric") or [])
    sections = cast(list[JsonObject], detail.get("sections") or [])
    header = [Paragraph("Objective section", styles["worksheet_header"])]
    header.extend(
        Paragraph(
            escape(str(c.get("label") or c.get("id") or "")), styles["worksheet_scale_header"]
        )
        for c in rubric
    )
    rows = [header]
    for index, section in enumerate(sections, start=1):
        objective = str(
            section.get("objective_text") or section.get("section_id") or f"Section {index}"
        )
        row = [Paragraph(f"{index}. {escape(objective)}", styles["worksheet_criterion"])]
        row.extend(Paragraph("[  ]", styles["worksheet_checkbox"]) for _ in rubric)
        rows.append(row)
    criterion_count = max(len(rubric), 1)
    score_col = 28
    first_col = 176 - score_col * criterion_count
    table = Table(
        rows,
        colWidths=[max(first_col, 40) * mm] + [score_col * mm] * criterion_count,
        hAlign="LEFT",
        repeatRows=1,
    )
    table.setStyle(_grid_style(header_row=True))
    return table


def _clarity_table(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> Table:
    diagnostic = _mapping(detail.get("clarity_diagnostic"))
    label = str(diagnostic.get("label") or "Overall clarity (1-4)")
    rows = [
        [
            Paragraph(escape(label), styles["table_label"]),
            Paragraph("[ 1 ]  [ 2 ]  [ 3 ]  [ 4 ]", styles["worksheet_checkbox"]),
        ]
    ]
    table = Table(rows, colWidths=[60 * mm, 116 * mm], hAlign="LEFT")
    table.setStyle(_grid_style())
    return table


def _notes_table(styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [_label("Strengths", styles), Paragraph("", styles["note_box"])],
        [_label("Concerns", styles), Paragraph("", styles["note_box"])],
        [_label("Recommendation", styles), Paragraph("", styles["note_box"])],
    ]
    table = Table(rows, colWidths=[36 * mm, 140 * mm], hAlign="LEFT", rowHeights=[18 * mm] * 3)
    table.setStyle(_grid_style())
    return table


def _kv_table(rows: list, styles: dict[str, ParagraphStyle]) -> Table:
    table = Table(rows, colWidths=[38 * mm, 138 * mm], hAlign="LEFT")
    table.setStyle(_grid_style(label_col=True))
    return table


def _grid_style(*, header_row: bool = False, label_col: bool = False) -> TableStyle:
    commands = [
        ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#dfd7cf")),
        ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e8e1d9")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]
    if header_row:
        commands.append(("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#faf7f4")))
    if label_col:
        commands.append(("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#faf7f4")))
    return TableStyle(commands)


def _section_heading(text: str, styles: dict[str, ParagraphStyle]) -> Paragraph:
    return Paragraph(escape(text), styles["section"])


def _label(text: str, styles: dict[str, ParagraphStyle]) -> Paragraph:
    return Paragraph(escape(text), styles["table_label"])


def _value(value: object, styles: dict[str, ParagraphStyle]) -> Paragraph:
    if isinstance(value, Mapping):
        text = "<br/>".join(f"{escape(str(k))}: {escape(str(v))}" for k, v in value.items() if v)
        return Paragraph(text or "—", styles["table_value"])
    if isinstance(value, list):
        text = "<br/>".join(f"- {escape(str(item))}" for item in value if str(item).strip())
        return Paragraph(text or "—", styles["table_value"])
    return Paragraph(escape(_value_or_dash(value)), styles["table_value"])


def _mapping(value: object) -> Mapping[str, object]:
    return value if isinstance(value, Mapping) else {}


def _page_template(detail: Mapping[str, object], styles: dict[str, ParagraphStyle]):
    packet_code = str(detail.get("packet_code") or "H2")

    def _draw(canvas, doc) -> None:
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#6e6a78"))
        canvas.drawString(doc.leftMargin, 10 * mm, packet_code)
        canvas.drawRightString(A4[0] - doc.rightMargin, 10 * mm, f"Page {doc.page}")
        canvas.restoreState()

    return _draw


def _styles() -> dict[str, ParagraphStyle]:
    sample = getSampleStyleSheet()
    ink = colors.HexColor("#1f1d26")
    muted = colors.HexColor("#6e6a78")
    accent = colors.HexColor("#b85c1f")
    return {
        "title": ParagraphStyle(
            "H2Title",
            parent=sample["Title"],
            fontName="Helvetica-Bold",
            fontSize=18,
            leading=22,
            textColor=ink,
            alignment=TA_LEFT,
            spaceAfter=2,
        ),
        "eyebrow": ParagraphStyle(
            "H2Eyebrow",
            parent=sample["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=11,
            textColor=accent,
            spaceAfter=0,
        ),
        "section": ParagraphStyle(
            "H2Section",
            parent=sample["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=14,
            textColor=ink,
            spaceAfter=4,
        ),
        "step_title": ParagraphStyle(
            "H2StepTitle",
            parent=sample["Heading3"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13,
            textColor=ink,
            spaceAfter=1,
        ),
        "step_meta": ParagraphStyle(
            "H2StepMeta",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10,
            textColor=muted,
            spaceAfter=2,
        ),
        "block_label": ParagraphStyle(
            "H2BlockLabel",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10,
            textColor=accent,
            spaceAfter=1,
        ),
        "body": ParagraphStyle(
            "H2Body",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=12,
            textColor=ink,
            alignment=TA_LEFT,
        ),
        "body_bold": ParagraphStyle(
            "H2BodyBold",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=9.5,
            leading=12,
            textColor=ink,
            alignment=TA_LEFT,
        ),
        "body_small": ParagraphStyle(
            "H2BodySmall",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8,
            leading=10,
            textColor=ink,
            alignment=TA_LEFT,
        ),
        "table_label": ParagraphStyle(
            "H2TableLabel",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10.5,
            textColor=muted,
        ),
        "table_value": ParagraphStyle(
            "H2TableValue",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=ink,
            splitLongWords=1,
        ),
        "worksheet_header": ParagraphStyle(
            "H2WHeader",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10.5,
            textColor=ink,
        ),
        "worksheet_scale_header": ParagraphStyle(
            "H2WScale",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=7.5,
            leading=9,
            alignment=TA_LEFT,
            textColor=ink,
        ),
        "worksheet_criterion": ParagraphStyle(
            "H2WCriterion",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=ink,
        ),
        "worksheet_checkbox": ParagraphStyle(
            "H2WCheckbox",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=12,
            textColor=ink,
            alignment=TA_LEFT,
        ),
        "note_box": ParagraphStyle(
            "H2NoteBox",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=10.5,
            textColor=colors.white,
        ),
    }


def _text(value: str) -> str:
    text = value.strip()
    if not text:
        return "—"
    normalized = re.sub(r"(?m)^#{1,6}\s*", "", text.replace("\r\n", "\n"))
    normalized = re.sub(r"\*\*(.*?)\*\*", r"\1", normalized)
    normalized = normalized.replace("‑", "-").replace("–", "-").replace(" ", " ")
    return escape(normalized).replace("\n", "<br/>")


def _value_or_dash(value: object) -> str:
    if value is None:
        return "—"
    if isinstance(value, str):
        return value.strip() or "—"
    return str(value)
