"""What a writer is told when its drawing does not compile."""

from app.shared.tikz_svg import first_error

LOG = [
    "This is pdfTeX",
    "! LaTeX Error: There's no line here to end.",
    "",
    "See the LaTeX manual or LaTeX Companion for explanation.",
    "Type  H <return>  for immediate help.",
    " ...                                              ",
    "                                                  ",
    r"l.7 \draw (0,0) -- (1,1) node {A \\",
    "                                    B};",
    "! Emergency stop.",
]


def test_the_first_error_comes_with_the_line_tex_stopped_on() -> None:
    assert first_error(LOG) == (
        r"LaTeX Error: There's no line here to end. "
        r"(TeX stopped at l.7 \draw (0,0) -- (1,1) node {A \\)"
    )


def test_an_error_without_a_line_is_given_as_it_is() -> None:
    assert first_error(["! Undefined control sequence."]) == "Undefined control sequence."


def test_a_log_with_no_error_says_tex_refused_it() -> None:
    assert first_error(["fine"]) == "TeX refused it"
