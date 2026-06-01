"""Offline student study-pack PDF (owner mandate: self-contained take-home pack).

Renders a PostClassReviewPack manifest into a self-contained PDF a student can use
at home with no server dependency: lesson context, the objectives the pack
covers, then each review section's explanation / worked-example / practice blocks.
This is the learner-facing offline counterpart to the rater worksheet PDF.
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
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.shared.json_types import JsonObject


def render_study_pack_pdf(manifest: Mapping[str, object]) -> bytes:
    """Render a study-pack manifest into a self-contained take-home PDF."""
    buffer = BytesIO()
    subtopic = _value_or_dash(manifest.get("subtopic"))
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=15 * mm,
        title=f"Study pack — {subtopic}",
        author="Plan-to-Tutor",
        pageCompression=0,
    )
    styles = _styles()
    story = _story(manifest, styles)
    footer = _page_template(manifest, styles)
    document.build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()


def _story(manifest: Mapping[str, object], styles: dict[str, ParagraphStyle]) -> list:
    story: list = [
        Paragraph("Your study pack", styles["title"]),
        Paragraph("Take-home review", styles["eyebrow"]),
        Spacer(1, 3 * mm),
        Paragraph(_heading(manifest), styles["subheading_strong"]),
        Paragraph(_context_line(manifest), styles["subheading"]),
        Spacer(1, 4 * mm),
        Paragraph("What you'll review", styles["section"]),
        _objectives_table(_objectives(manifest), styles),
        Spacer(1, 5 * mm),
    ]
    sections = [
        step
        for step in cast(list[JsonObject], manifest.get("steps") or [])
        if str(step.get("status") or "") != "skip"
    ]
    for index, step in enumerate(sections, start=1):
        story.extend(_section(step, index, styles))
    if not sections:
        story.append(Paragraph("No review sections available.", styles["body"]))
    return story


def _heading(manifest: Mapping[str, object]) -> str:
    subject = _value_or_dash(manifest.get("subject"))
    grade = _value_or_dash(manifest.get("grade"))
    subtopic = _value_or_dash(manifest.get("subtopic"))
    return f"{subtopic} — {grade} {subject}"


def _context_line(manifest: Mapping[str, object]) -> str:
    week = manifest.get("week")
    pieces = [
        _value_or_dash(manifest.get("subject")),
        _value_or_dash(manifest.get("grade")),
        _value_or_dash(manifest.get("term")),
        f"Week {week}" if week is not None else "Week —",
        _value_or_dash(manifest.get("topic")),
    ]
    return " · ".join(pieces)


def _objectives(manifest: Mapping[str, object]) -> list[JsonObject]:
    objectives = manifest.get("lesson_plan_objectives")
    if isinstance(objectives, list):
        return [obj for obj in objectives if isinstance(obj, dict)]
    return []


def _objectives_table(objectives: list[JsonObject], styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [
            Paragraph(f"{index + 1}.", styles["body_bold"]),
            Paragraph(
                escape(
                    str(
                        objective.get("objective_text")
                        or objective.get("curriculum_objective_text")
                        or "—"
                    )
                ),
                styles["body"],
            ),
        ]
        for index, objective in enumerate(objectives)
    ]
    table = Table(
        rows
        or [[Paragraph("—", styles["body"]), Paragraph("No objectives listed.", styles["body"])]],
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


def _section(step: JsonObject, index: int, styles: dict[str, ParagraphStyle]) -> list:
    title = str(step.get("title") or step.get("step_id") or f"Section {index}")
    parts: list = [
        Paragraph(f"{index}. {_text(title)}", styles["step_title"]),
        HRFlowable(color=colors.HexColor("#e8e1d9"), thickness=0.6, width="100%"),
        Spacer(1, 2 * mm),
    ]
    for block in cast(list[JsonObject], step.get("blocks") or []):
        parts.extend(_block(block, styles))
    parts.extend([Spacer(1, 4 * mm)])
    return parts


def _block(block: JsonObject, styles: dict[str, ParagraphStyle]) -> list:
    block_type = str(block.get("type") or "")
    if block_type == "explanation":
        return [
            Paragraph("Explanation", styles["block_label"]),
            Paragraph(_text(str(block.get("content") or "")), styles["body"]),
            Spacer(1, 2 * mm),
        ]
    if block_type == "worked_example":
        steps = cast(list[JsonObject], block.get("steps") or [])
        return [
            Paragraph("Worked example", styles["block_label"]),
            Paragraph(f"<b>Problem:</b> {_text(str(block.get('problem') or ''))}", styles["body"]),
            *[Paragraph(_worked_step(step), styles["body"]) for step in steps],
            Paragraph(
                f"<b>Answer:</b> {_text(str(block.get('final_answer') or ''))}", styles["body"]
            ),
            Spacer(1, 2 * mm),
        ]
    if block_type == "practice":
        parts = [
            Paragraph("Practice", styles["block_label"]),
            Paragraph(
                f"<b>Question:</b> {_text(str(block.get('question') or ''))}", styles["body"]
            ),
        ]
        hints = cast(list, block.get("hints") or [])
        if hints:
            parts.append(Paragraph(f"<b>Hints:</b> {_bullets(hints)}", styles["body"]))
        answer = str(block.get("answer") or "").strip()
        if answer:
            parts.append(Paragraph(f"<b>Answer:</b> {_text(answer)}", styles["answer"]))
        parts.append(Spacer(1, 2 * mm))
        return parts
    if block_type == "visual":
        caption = str(block.get("caption") or "").strip()
        if caption:
            return [
                Paragraph("Visual", styles["block_label"]),
                Paragraph(_text(caption), styles["body"]),
                Spacer(1, 2 * mm),
            ]
    return []


def _worked_step(step: Mapping[str, object]) -> str:
    label = str(step.get("label") or "").strip()
    content = str(step.get("content") or "").strip()
    if label and content:
        return f"<b>{escape(label)}:</b> {_text(content)}"
    return _text(content or label)


def _page_template(manifest: Mapping[str, object], styles: dict[str, ParagraphStyle]):
    label = _value_or_dash(manifest.get("subtopic"))

    def _draw(canvas, doc) -> None:
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#6e6a78"))
        canvas.drawString(doc.leftMargin, 10 * mm, f"Study pack · {label}"[:90])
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
            "PackTitle",
            parent=sample["Title"],
            fontName="Helvetica-Bold",
            fontSize=18,
            leading=22,
            textColor=ink,
            alignment=TA_LEFT,
            spaceAfter=2,
        ),
        "eyebrow": ParagraphStyle(
            "PackEyebrow",
            parent=sample["Normal"],
            fontName="Helvetica-Bold",
            fontSize=9,
            leading=11,
            textColor=accent,
            spaceAfter=0,
        ),
        "subheading_strong": ParagraphStyle(
            "PackSubheadingStrong",
            parent=sample["Normal"],
            fontName="Helvetica-Bold",
            fontSize=12,
            leading=15,
            textColor=ink,
            spaceAfter=2,
        ),
        "subheading": ParagraphStyle(
            "PackSubheading",
            parent=sample["Normal"],
            fontName="Helvetica",
            fontSize=10,
            leading=13,
            textColor=muted,
            spaceAfter=0,
        ),
        "section": ParagraphStyle(
            "PackSection",
            parent=sample["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12,
            leading=15,
            textColor=ink,
            spaceAfter=4,
        ),
        "step_title": ParagraphStyle(
            "PackStepTitle",
            parent=sample["Heading3"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=14,
            textColor=ink,
            spaceAfter=1,
        ),
        "block_label": ParagraphStyle(
            "PackBlockLabel",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=8.5,
            leading=10,
            textColor=accent,
            spaceAfter=1,
        ),
        "body": ParagraphStyle(
            "PackBody",
            parent=sample["BodyText"],
            fontName="Helvetica",
            fontSize=10,
            leading=13,
            textColor=ink,
            alignment=TA_LEFT,
            spaceAfter=1,
        ),
        "body_bold": ParagraphStyle(
            "PackBodyBold",
            parent=sample["BodyText"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=13,
            textColor=ink,
            alignment=TA_LEFT,
        ),
        "answer": ParagraphStyle(
            "PackAnswer",
            parent=sample["BodyText"],
            fontName="Helvetica-Oblique",
            fontSize=9.5,
            leading=12,
            textColor=muted,
            alignment=TA_LEFT,
        ),
    }


def _text(value: str) -> str:
    text = value.strip()
    if not text:
        return "—"
    return _rich(_normalize_markdown(text))


def _bullets(items: list[object]) -> str:
    texts = [str(item).strip() for item in items if str(item).strip()]
    if not texts:
        return "—"
    return "<br/>".join(f"- {_rich(_normalize_markdown(text))}" for text in texts)


# Unicode punctuation the base-14 Helvetica font cannot render -> ASCII fallbacks.
_GLYPH_FALLBACKS = {
    "‑": "-",  # non-breaking hyphen
    "‐": "-",  # hyphen
    "‒": "-",  # figure dash
    "–": "-",  # en dash
    "—": "—",  # em dash (Helvetica renders this)
    " ": " ",  # non-breaking space
    "−": "-",  # minus sign
}


def _normalize_markdown(text: str) -> str:
    normalized = text.replace("\r\n", "\n")
    for glyph, replacement in _GLYPH_FALLBACKS.items():
        normalized = normalized.replace(glyph, replacement)
    normalized = re.sub(r"(?m)^#{1,6}\s*", "", normalized)
    normalized = re.sub(r"\*\*(.*?)\*\*", r"\1", normalized)
    normalized = re.sub(r"__(.*?)__", r"\1", normalized)
    normalized = re.sub(r"`([^`]*)`", r"\1", normalized)
    normalized = normalized.replace("\\(", "(").replace("\\)", ")")
    normalized = normalized.replace("\\[", "[").replace("\\]", "]")
    normalized = normalized.replace("\\*", "*")
    return normalized


def _rich(value: str) -> str:
    return escape(value.strip() or "—").replace("\n", "<br/>")


def _value_or_dash(value: object) -> str:
    if value is None:
        return "—"
    if isinstance(value, str):
        return value.strip() or "—"
    return str(value)
