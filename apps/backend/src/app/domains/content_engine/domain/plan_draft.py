"""A lesson plan being written from a document: one JSON file, rewritten or edited in place.

Writing never refuses content: a file may be saved half done. What stops it becoming the
lesson's plan is reported after every change and enforced only when it is submitted.
"""

from __future__ import annotations

import copy
from dataclasses import dataclass, field
from enum import Enum

from app.domains.content_engine.domain.draft import DraftError
from app.shared.json_types import JsonObject


class PlanDraftStatus(str, Enum):
    OPEN = "open"
    SUBMITTED = "submitted"


def _tokens(pointer: str) -> list[str]:
    if pointer == "":
        return []
    if not pointer.startswith("/"):
        raise DraftError(f"a path is a JSON pointer such as /steps/0/title, not {pointer!r}")
    return [token.replace("~1", "/").replace("~0", "~") for token in pointer[1:].split("/")]


def _changed(node: object, tokens: list[str], value: object, pointer: str) -> object:
    """``node`` with ``value`` at the place ``tokens`` name; ``-`` is one past a list's end."""
    if not tokens:
        return copy.deepcopy(value)
    head, rest = tokens[0], tokens[1:]
    if isinstance(node, dict) and (head in node or not rest):
        fields = {str(key): item for key, item in node.items()}
        return {**fields, head: _changed(fields.get(head), rest, value, pointer)}
    if isinstance(node, list):
        index = len(node) if head == "-" else int(head) if head.isdigit() else -1
        if 0 <= index < len(node):
            return [*node[:index], _changed(node[index], rest, value, pointer), *node[index + 1 :]]
        if index == len(node) and not rest:
            return [*node, copy.deepcopy(value)]
    raise DraftError(f"{pointer} does not name a place in the plan")


def set_at(document: JsonObject, pointer: str, value: object) -> JsonObject:
    """``document`` with ``value`` at ``pointer``: a field replaced, or an item added with ``-``."""
    changed = _changed(document, _tokens(pointer), value, pointer)
    if not isinstance(changed, dict):
        raise DraftError("the whole plan is a JSON object")
    return {str(key): item for key, item in changed.items()}


@dataclass
class PlanDraft:
    draft_id: str
    #: The lesson period the plan is for.
    session_id: str
    #: The document the plan is written from, as text.
    source: str
    #: The plan's content so far: what the teacher's own plan would hold.
    document: JsonObject = field(default_factory=dict)
    status: PlanDraftStatus = PlanDraftStatus.OPEN
    #: The plan version it became once submitted.
    plan_version_id: str | None = None
    #: Who works on the draft; only they may.
    created_by: str = ""
    #: Whose plan it is: the teacher it is saved for.
    author: str | None = None

    def write(self, document: object) -> None:
        self._refuse_if_submitted()
        if not isinstance(document, dict):
            raise DraftError("the plan is a JSON object")
        self.document = {str(key): value for key, value in copy.deepcopy(document).items()}

    def edit(self, pointer: str, value: object) -> None:
        self._refuse_if_submitted()
        self.document = set_at(self.document, pointer, value)

    def submitted(self, plan_version_id: str) -> None:
        self._refuse_if_submitted()
        self.status = PlanDraftStatus.SUBMITTED
        self.plan_version_id = plan_version_id

    def _refuse_if_submitted(self) -> None:
        if self.status is PlanDraftStatus.SUBMITTED:
            raise DraftError(f"plan draft {self.draft_id} is already {self.plan_version_id}")
