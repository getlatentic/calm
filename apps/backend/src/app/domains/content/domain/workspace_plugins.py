"""Which library materials a workspace's classes can make."""

from __future__ import annotations

from collections.abc import Collection, Mapping


def types_off(library: Mapping[str, frozenset[str]], added: Collection[str]) -> set[str]:
    """The types the library's plugins add that no plugin the workspace added brings.

    ``library`` is each library folder with the types its plugins add. A type that is not in
    the library at all, such as a built-in or a shipped one, is never off.
    """
    on = {slug for folder in added for slug in library.get(folder, frozenset())}
    return {slug for slugs in library.values() for slug in slugs} - on
