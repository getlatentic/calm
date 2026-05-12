from app.domains.artefacts.types.lesson_plan.infrastructure.textbook_retrieval import rank_bm25


def test_rank_bm25_prefers_stronger_objective_match():
    references = [
        {
            "section_ref": "tb-fractions",
            "title": "Fractions to decimals",
            "retrieval_text": "Convert fractions to decimals and decimals to fractions.",
            "record_type": "exposition",
            "type": "textbook_record",
        },
        {
            "section_ref": "tb-hcf",
            "title": "Highest common factor",
            "retrieval_text": "Find the highest common factor of whole numbers.",
            "record_type": "worked_example",
            "type": "textbook_record",
        },
    ]

    ranked = rank_bm25(
        "Convert fractions to decimals",
        references,
        text_getter=lambda ref: " ".join(
            str(ref.get(key) or "") for key in ["title", "retrieval_text", "record_type"]
        ),
    )

    assert ranked[0][1]["section_ref"] == "tb-fractions"
