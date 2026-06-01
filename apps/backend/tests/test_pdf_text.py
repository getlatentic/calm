"""Unit tests for the shared PDF text normaliser.

Guards the regressions that motivated the shared module: rater worksheets used
to render literal "\\n" escape sequences and tofu boxes for unicode dashes
because the three PDF builders carried drifting copies of this logic.
"""

from app.shared.pdf_text import (
    normalize_pdf_text,
    pdf_bullets,
    pdf_markup,
    pdf_paragraph,
)


def test_literal_newline_escapes_become_real_newlines() -> None:
    # Models emit the two characters backslash + n inside prose; they must break.
    out = normalize_pdf_text("12 = 2\\n15 = 3\\n20 = 4")
    assert "\\n" not in out
    assert out == "12 = 2\n15 = 3\n20 = 4"


def test_unicode_dashes_fall_back_to_ascii() -> None:
    # Non-breaking hyphen, en dash, figure dash, minus -> ASCII hyphen.
    out = normalize_pdf_text("prime‑factor 5–6 non‑zero −3")
    assert "‑" not in out and "–" not in out and "−" not in out
    assert out == "prime-factor 5-6 non-zero -3"


def test_single_asterisk_emphasis_stripped_but_multiplication_kept() -> None:
    assert normalize_pdf_text("- *Step 1*: factorise") == "- Step 1: factorise"
    # A bare multiplication asterisk (spaces around it) is not emphasis.
    assert normalize_pdf_text("Compute 3 * 4 = 12") == "Compute 3 * 4 = 12"


def test_bold_and_headings_stripped() -> None:
    assert normalize_pdf_text("### Title\nThis is **bold**") == "Title\nThis is bold"


def test_pdf_markup_escapes_and_breaks() -> None:
    markup = pdf_markup("a <b> & c\nnext line")
    assert "&lt;b&gt;" in markup
    assert "&amp;" in markup
    assert "<br/>" in markup


def test_pdf_markup_allow_breaks_inserts_zero_width_spaces() -> None:
    markup = pdf_markup("AT-12/34.56", allow_breaks=True)
    assert "​" in markup


def test_pdf_paragraph_end_to_end() -> None:
    # literal newline + unicode dash + emphasis + xml-special, all handled.
    out = pdf_paragraph("*Step*: prime‑factor\\n3 < 4")
    assert "\\n" not in out
    assert "‑" not in out
    assert "<br/>" in out
    assert "&lt;" in out
    assert "*" not in out


def test_pdf_paragraph_blank_is_dash() -> None:
    assert pdf_paragraph("   ") == "—"


def test_pdf_bullets_skips_blanks_and_normalises() -> None:
    assert pdf_bullets(["one–two", "", "  three  "]) == "- one-two<br/>- three"
    assert pdf_bullets([]) == "—"
