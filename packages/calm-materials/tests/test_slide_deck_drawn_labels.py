"""A drawing whose labels run together, or are too many to read, is sent back."""

from __future__ import annotations

from slide_deck_support import deck, slide

from calm_materials.checks.slide_deck.drawn_labels import unreadable_labels

#: A counting chart a writer drew: numbers wider than the 1 cm cells they sit in.
CRAMPED_TABLE = r"""\begin{tikzpicture}
  \draw[step=1cm] (0,0) grid (4,2);
  \node at (0.5,1.5) {$0$};
  \node at (1.5,1.5) {$100,000$};
  \node at (2.5,1.5) {$200,000$};
  \node at (3.5,1.5) {$300,000$};
  \node at (0.5,0.5) {$400,000$};
  \node at (1.5,0.5) {$500,000$};
  \node at (2.5,0.5) {$600,000$};
  \node at (3.5,0.5) {$700,000$};
\end{tikzpicture}"""

#: A bar model with two labels, each with room in its part.
BAR_MODEL = r"""\begin{tikzpicture}
  \draw[thick] (0,0) rectangle (8,1);
  \draw[thick] (3,0) -- (3,1);
  \node at (1.5,0.5) {\Large 3 parts};
  \node at (5.5,0.5) {\Large 5 parts};
  \node[above] at (4,1.3) {\Large 8 parts in all};
\end{tikzpicture}"""

#: A number line is checked by its own rules, not these.
NUMBER_LINE = r"""\begin{tikzpicture}
  \draw[thick] (0,0) -- (10,0);
  \node[below] at (0,0) {\Huge 6};
  \node[below] at (10,0) {\Huge 7};
  \node[above] at (9,0.4) {\Huge 6.9};
\end{tikzpicture}"""


def _drawing(figure: str) -> dict[str, object]:
    return {**slide("See the chart"), "figure": figure}


def test_a_table_of_numbers_drawn_in_small_cells_goes_back() -> None:
    issues = unreadable_labels(deck(core1=[slide("Intro"), _drawing(CRAMPED_TABLE)]))

    assert issues == [
        "core1: slide 2: the drawing has 8 labels, more than a class can read from the back; "
        "keep at most 7, or write the numbers as points",
        "core1: slide 2: the labels $0$ and $100,000$ stand 1 apart and need 1.6, so they print "
        "over each other; give each label room, or write a table of numbers as points rather "
        "than drawing it",
    ]


def test_labels_with_room_of_their_own_have_no_fault() -> None:
    assert unreadable_labels(deck(core1=[_drawing(BAR_MODEL), _drawing(NUMBER_LINE)])) == []
