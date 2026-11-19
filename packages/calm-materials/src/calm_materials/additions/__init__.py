"""What each content type's plugin adds to its content when it is saved.

Each adder is one tool a plugin lists under ``adds``.
"""

from __future__ import annotations

from collections.abc import Mapping

from calm.engine.drafting.draft_tools import Adder

from calm_materials.additions.slide_deck import slide_deck_cover

#: Each adder by the name of the MCP tool a plugin lists to have its content finished with it.
ADDERS: Mapping[str, Adder] = {"slide_deck_cover": slide_deck_cover}
