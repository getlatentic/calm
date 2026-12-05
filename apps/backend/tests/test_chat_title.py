from app.domains.content_engine.application.chat_title import auto_title


def test_a_chat_is_named_for_the_first_sentence_of_what_was_asked() -> None:
    assert (
        auto_title("Make worked examples for this lesson.")
        == "Make worked examples for this lesson"
    )
    assert auto_title("Shorter answers. Also fix the title") == "Shorter answers"
    assert auto_title("  Make\n  the   slides\tsimpler  ") == "Make the slides simpler"


def test_a_long_first_sentence_is_cut_at_a_word() -> None:
    title = auto_title(
        "Make the problems in the first two sections easier, with smaller numbers please"
    )
    assert title == "Make the problems in the first two sections…"
    assert title is not None and len(title) <= 49


def test_a_message_that_says_nothing_names_nothing() -> None:
    assert auto_title("") is None
    assert auto_title("  ...  ") is None


def test_one_word_longer_than_the_limit_is_cut_where_it_is() -> None:
    assert auto_title("x" * 60, limit=10) == "xxxxxxxxxx…"
