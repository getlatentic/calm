"""Which materials a teacher can switch off."""

from __future__ import annotations

#: The materials beyond the core ones. A teacher turns these on or off; the plan, the lesson note,
#: the revision note and the class test are always on.
OPTIONAL_TYPES = frozenset({"slide-deck", "exam-questions", "worked-examples"})
