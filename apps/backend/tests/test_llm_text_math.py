r"""LaTeX math survives JSON-escape decoding, regardless of delimiter family.

Regression guard for the corruption where ``decode_llm_json_escapes`` only
treated ``$…$`` as math and so mangled ``\(\frac{2}{5}\)`` into
``\(`` + form-feed + ``rac{2}{5}\)`` (``\f`` decoded as form-feed).
"""

from __future__ import annotations

from app.shared.llm_text import decode_llm_json_escapes, repair_math_control_chars


def test_decode_preserves_paren_delimited_math() -> None:
    text = r"For example \(\frac{2}{5}\) and \(5 \times \frac{1}{4}\)."
    # No corruption: backslash-f / backslash-t inside \(...\) stay intact.
    assert decode_llm_json_escapes(text) == text
    assert "\f" not in decode_llm_json_escapes(text)
    assert "\t" not in decode_llm_json_escapes(text)


def test_decode_preserves_bracket_block_math() -> None:
    text = r"\[\frac{a}{b} = \frac{c}{d}\]"
    assert decode_llm_json_escapes(text) == text


def test_decode_still_decodes_escapes_outside_math() -> None:
    # Literal backslash-n between paragraphs is a real escape and must decode,
    # while the math run is left untouched.
    text = r"First line.\n\nThen \(\frac{1}{2}\)."
    decoded = decode_llm_json_escapes(text)
    assert "\n\n" in decoded
    assert r"\frac{1}{2}" in decoded


def test_repair_reverses_corrupted_math() -> None:
    corrupted = "Add \\(\frac{2}{5}\\) here"  # noqa: W605 — \f is the corruption
    # Sanity: the corrupted form actually contains a form-feed, not "\f".
    assert "\f" in corrupted
    repaired = repair_math_control_chars(corrupted)
    assert repaired == r"Add \(\frac{2}{5}\) here"
    # Idempotent: repairing clean math is a no-op.
    assert repair_math_control_chars(repaired) == repaired


def test_repair_leaves_real_newlines_outside_math() -> None:
    text = "Para one.\n\nPara two with \\(\frac{1}{2}\\)."  # noqa: W605
    repaired = repair_math_control_chars(text)
    # The paragraph break outside math is preserved; only the math is repaired.
    assert "Para one.\n\nPara two" in repaired
    assert r"\frac{1}{2}" in repaired
