from calm.text.docstrings import dedented


def test_the_margin_the_lines_share_is_removed_and_their_own_indent_stays() -> None:
    raw = "Add a block.\n\n        Takes:\n          block_id: the id.\n        "
    assert dedented(raw) == "Add a block.\n\nTakes:\n  block_id: the id.\n"


def test_a_docstring_python_313_already_dedented_is_unchanged() -> None:
    already = "Add a block.\n\nTakes:\n  block_id: the id.\n"
    assert dedented(already) == already


def test_a_one_line_docstring_is_unchanged() -> None:
    assert dedented("Set the title.") == "Set the title."
