"""Checks any material's draft can use, and the shape of a check.

A check reads ``{"draft": {"type", "sections"}, "source": {...} | None}`` and returns the faults it
finds, each naming its step; an empty list means the draft passes. ``source`` is what the lesson
holds that the draft must agree with: its approved note and its objectives.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping

Rule = Callable[[Mapping[str, object]], list[str]]
