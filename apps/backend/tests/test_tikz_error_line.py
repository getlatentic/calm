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


SOURCE = "\n".join(
    (
        r"\begin{tikzpicture}",
        r"\draw (0,0) -- (1,1);",
        r"\draw (1,1) node {A \\ B};",
        r"\end{tikzpicture}",
    )
)


def test_the_line_is_counted_in_the_drawing_not_the_wrapper() -> None:
    assert first_error(LOG, SOURCE) == (
        r"LaTeX Error: There's no line here to end. "
        r"(line 4 of the drawing: \draw (0,0) -- (1,1) node {A \\)"
    )


def test_an_error_past_the_last_line_is_at_the_end_of_the_drawing() -> None:
    log = ["! Missing } inserted.", r"l.99 \end{document}"]
    assert first_error(log, SOURCE) == (
        r"Missing } inserted. (at the end of the drawing, near: \end{document})"
    )


def test_an_error_without_a_line_is_given_as_it_is() -> None:
    assert first_error(["! Undefined control sequence."], SOURCE) == "Undefined control sequence."


def test_a_log_with_no_error_says_tex_refused_it() -> None:
    assert first_error(["fine"], SOURCE) == "TeX refused it"
