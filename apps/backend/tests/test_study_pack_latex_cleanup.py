"""Study-pack item writer reuses the lesson-plan LaTeX cleaner (no raw \\(...\\))."""

from __future__ import annotations

from app.domains.artefacts.types.post_class_review_pack.application.item_writer import (
    DspyReviewPackItemWriter,
)


def test_clean_latex_converts_inline_and_display_delimiters():
    writer = DspyReviewPackItemWriter.__new__(DspyReviewPackItemWriter)
    # \(...\) -> $...$ ; \[...\] -> $$
    out = writer._clean_latex(r"Area is \(2^3 \times 3\) and \[x = y\].")
    assert "\\(" not in out and "\\)" not in out
    assert "\\[" not in out and "\\]" not in out
    assert "$2^3" in out
    assert "$$" in out


def test_clean_latex_noop_on_plain_text():
    writer = DspyReviewPackItemWriter.__new__(DspyReviewPackItemWriter)
    assert writer._clean_latex("Plain text, no math.") == "Plain text, no math."
