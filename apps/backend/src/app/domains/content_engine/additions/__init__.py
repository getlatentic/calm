"""What each content type's plugin adds to its content when it is saved.

Each adder is one tool of the app's MCP server.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping

from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanView

from app.domains.content_engine.additions.slide_deck import slide_deck_cover

#: Reads the lesson's plan, when the draft has one, and answers the fields to add.
Adder = Callable[[SessionPlanView | None], JsonObject]

#: Each adder by the name of the MCP tool a plugin lists to have its content finished with it.
ADDERS: Mapping[str, Adder] = {"slide_deck_cover": slide_deck_cover}
