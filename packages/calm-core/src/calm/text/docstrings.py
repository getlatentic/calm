"""A docstring as Python 3.13 compiles it, so prompt text reads the same on every version."""

from __future__ import annotations


def dedented(doc: str) -> str:
    """``doc`` without the indentation its continuation lines share.

    Python 3.13 removes that indentation when it compiles a docstring and earlier versions keep
    it. The text the model reads, and the requests recorded from it, must not depend on the
    interpreter, so docstrings that become prompts pass through here. A line with only
    whitespace becomes empty and the first line is left as written, as in 3.13.
    """
    first, *rest = doc.expandtabs().split("\n")
    indents = [len(line) - len(line.lstrip()) for line in rest if line.strip()]
    margin = min(indents, default=0)
    return "\n".join([first, *(line[margin:].rstrip() if line.strip() else "" for line in rest)])
