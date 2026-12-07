"""What the admin holds is what some route asks for, and never a research surface."""

from __future__ import annotations

import ast
from pathlib import Path

from migrations.data.casbin_policy_seed import _CAPABILITY_POLICIES

ROUTES = Path("src/app/domains")
RESEARCH_SURFACES = {
    "experiment",
    "rating",
    "assignment",
    "audit",
    "study",
    "synthetic",
    "execution",
}


def _verbs_the_routes_require() -> set[tuple[str, str]]:
    verbs: set[tuple[str, str]] = set()
    for path in ROUTES.rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not (isinstance(node, ast.Call) and getattr(node.func, "id", "") == "requires"):
                continue
            named = {kw.arg: kw.value for kw in node.keywords}
            obj, act = named.get("obj"), named.get("act")
            if isinstance(obj, ast.Constant) and isinstance(act, ast.Constant):
                verbs.add((str(obj.value), str(act.value)))
    return verbs


def _held(role: str) -> set[tuple[str, str]]:
    return {(obj, act) for held_by, obj, act in _CAPABILITY_POLICIES if held_by == role}


def test_every_verb_the_admin_holds_is_asked_for_by_a_route() -> None:
    assert _held("admin") - _verbs_the_routes_require() == set()


def test_the_admin_holds_no_verb_of_a_research_surface() -> None:
    surfaces = {obj.split(":")[0] for obj, _ in _held("admin")}
    assert surfaces & RESEARCH_SURFACES == set()
