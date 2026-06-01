"""Shared text normalisation for the offline PDF builders.

The study-pack PDF (student) and the H1/H2 worksheet PDFs (rater) all render
LLM-authored content with ReportLab's base-14 Helvetica, which has a limited
glyph set and treats real newlines as spaces. Each builder previously carried
its own copy of this logic, and they drifted: the student pack learned to fall
back unicode dashes to ASCII while the rater worksheets did not, so rater PDFs
showed tofu boxes (■) for non-breaking hyphens / en dashes. Models also emit
*literal* escape sequences (the two characters ``\\`` + ``n``) inside prose,
which every builder rendered verbatim as "\\n".

This module is the single source of truth so the three builders stay in sync.
"""

from __future__ import annotations

import re
from xml.sax.saxutils import escape

# Unicode punctuation the base-14 Helvetica font cannot render -> ASCII fallbacks.
GLYPH_FALLBACKS = {
    "‑": "-",  # non-breaking hyphen
    "‐": "-",  # hyphen
    "‒": "-",  # figure dash
    "–": "-",  # en dash
    "—": "—",  # em dash (Helvetica renders this)
    " ": " ",  # non-breaking space
    "−": "-",  # minus sign
}

# Literal escape sequences (backslash + letter) models emit instead of real
# whitespace, e.g. "step:\\n1." -> real newline so the paragraph breaks.
_LITERAL_ESCAPES = {
    "\\n": "\n",
    "\\r": "\n",
    "\\t": " ",
}

# Tokens after which a zero-width space lets ReportLab wrap long unbreakable
# values (IDs, URLs) instead of overflowing the cell.
_BREAK_TOKENS = ("/", ".", "-", "_", "?", "&", "=")


def normalize_pdf_text(text: str) -> str:
    """Strip markdown, fix model escape sequences, and fall back unsafe glyphs.

    Returns plain text (with real newlines) ready for :func:`pdf_markup`.
    """
    normalized = text.replace("\r\n", "\n")
    for literal, replacement in _LITERAL_ESCAPES.items():
        normalized = normalized.replace(literal, replacement)
    for glyph, replacement in GLYPH_FALLBACKS.items():
        normalized = normalized.replace(glyph, replacement)
    normalized = re.sub(r"(?m)^#{1,6}\s*", "", normalized)
    normalized = re.sub(r"\*\*(.*?)\*\*", r"\1", normalized)
    # Strip *italic* emphasis but not a lone "3 * 4" — the asterisks must hug
    # non-space content (math content here uses × for multiplication).
    normalized = re.sub(r"\*(\S(?:[^*]*?\S)?)\*", r"\1", normalized)
    normalized = re.sub(r"__(.*?)__", r"\1", normalized)
    normalized = re.sub(r"`([^`]*)`", r"\1", normalized)
    normalized = normalized.replace("\\(", "(").replace("\\)", ")")
    normalized = normalized.replace("\\[", "[").replace("\\]", "]")
    normalized = normalized.replace("\\*", "*")
    return normalized


def pdf_markup(value: str, *, allow_breaks: bool = False) -> str:
    """Escape text for a ReportLab Paragraph and turn newlines into ``<br/>``.

    ``allow_breaks`` inserts zero-width spaces after path-like tokens so long
    unbreakable identifiers wrap inside narrow table cells.
    """
    escaped = escape(value.strip() or "—")
    if allow_breaks:
        for token in _BREAK_TOKENS:
            escaped = escaped.replace(token, f"{token}\u200b")
    return escaped.replace("\n", "<br/>")


def pdf_paragraph(value: str, *, allow_breaks: bool = False) -> str:
    """Normalise then mark up free-text content for a Paragraph in one step."""
    text = value.strip()
    if not text:
        return "—"
    return pdf_markup(normalize_pdf_text(text), allow_breaks=allow_breaks)


def pdf_bullets(items: list[object]) -> str:
    """Render a list of items as ``- ``-prefixed lines joined by ``<br/>``."""
    texts = [str(item).strip() for item in items if str(item).strip()]
    if not texts:
        return "—"
    return "<br/>".join(f"- {pdf_paragraph(text)}" for text in texts)
