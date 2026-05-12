from __future__ import annotations

import math
import re
from collections import Counter
from typing import Callable, Iterable, TypeVar

from app.shared.json_types import JsonObject

T = TypeVar("T")

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def tokenize_text(text: str) -> list[str]:
    return [token for token in _TOKEN_RE.findall(text.lower()) if len(token) > 1]


def build_query_text(*parts: object) -> str:
    flattened: list[str] = []
    for part in parts:
        if isinstance(part, str):
            if part.strip():
                flattened.append(part.strip())
        elif isinstance(part, Iterable) and not isinstance(part, (bytes, bytearray, dict)):
            for item in part:
                if isinstance(item, str) and item.strip():
                    flattened.append(item.strip())
    return " ".join(flattened)


def rank_bm25(
    query_text: str,
    documents: list[T],
    *,
    text_getter: Callable[[T], str],
    score_boost: Callable[[T], float] | None = None,
) -> list[tuple[float, T]]:
    query_tokens = tokenize_text(query_text)
    if not query_tokens or not documents:
        return [(0.0, document) for document in documents]

    tokenized_documents = [tokenize_text(text_getter(document)) for document in documents]
    document_count = len(tokenized_documents)
    average_length = (
        (sum(len(tokens) for tokens in tokenized_documents) / document_count)
        if document_count
        else 0.0
    )

    document_frequency: Counter[str] = Counter()
    for tokens in tokenized_documents:
        document_frequency.update(set(tokens))

    ranked: list[tuple[float, T]] = []
    query_terms = Counter(query_tokens)
    k1 = 1.5
    b = 0.75

    for document, tokens in zip(documents, tokenized_documents, strict=True):
        if not tokens:
            base_score = 0.0
        else:
            term_counts = Counter(tokens)
            doc_length = len(tokens)
            base_score = 0.0
            for term, query_tf in query_terms.items():
                term_frequency = term_counts.get(term, 0)
                if term_frequency == 0:
                    continue
                doc_freq = document_frequency.get(term, 0)
                idf = math.log(1.0 + ((document_count - doc_freq + 0.5) / (doc_freq + 0.5)))
                norm = k1 * (1.0 - b + b * (doc_length / average_length if average_length else 0.0))
                base_score += (
                    query_tf * idf * ((term_frequency * (k1 + 1.0)) / (term_frequency + norm))
                )

        if score_boost is not None:
            base_score += score_boost(document)
        ranked.append((base_score, document))

    ranked.sort(key=lambda item: item[0], reverse=True)
    return ranked


def truncate_text(text: str, *, max_chars: int) -> str:
    value = text.strip()
    if len(value) <= max_chars:
        return value
    return value[:max_chars] + "..."


def reference_search_text(reference: JsonObject) -> str:
    return " ".join(
        str(reference.get(key) or "")
        for key in [
            "title",
            "retrieval_text",
            "content",
            "record_type",
            "primary_subtopic_id",
            "matched_subtopic_id",
        ]
    )
