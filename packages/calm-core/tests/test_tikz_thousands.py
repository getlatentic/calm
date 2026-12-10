"""A number with thousands commas in a drawing's maths is set as one number, with no gaps."""

from __future__ import annotations

import re

import pytest

from calm.text.tikz_svg import tikz_available, tikz_to_svg

pytestmark = pytest.mark.skipif(not tikz_available(), reason="latex and dvisvgm are not installed")

_WIDTH = re.compile(r'<svg[^>]*\bwidth=["\']([\d.]+)')


def _width(label: str) -> float:
    svg = tikz_to_svg(f"\\begin{{tikzpicture}}\\node {{{label}}};\\end{{tikzpicture}}")
    assert svg is not None
    found = _WIDTH.search(svg)
    assert found is not None
    return float(found.group(1))


def test_a_comma_between_digits_takes_no_space_after_it() -> None:
    assert _width("$100,000$") == pytest.approx(_width("$100{,}000$"))


def test_a_comma_before_a_space_is_still_punctuation() -> None:
    assert _width("$1, 2$") > _width("$1,2$")
