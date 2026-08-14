"""Hold `docs/code-vocabulary.md` to the counts the tree actually has.

A vocabulary that quantifies its own drift is only useful while the numbers are true. Hand-
collected counts go stale in a sprint and nobody notices, so the doc states each number once,
in a table this test parses and recomputes.

Lowering a count is the work; raising one means the gap grew and should be argued for in the
same change.
"""

from __future__ import annotations

import ast
import re
import tomllib
from pathlib import Path

import pytest

_BACKEND_DIR = Path(__file__).resolve().parents[1]
_DOMAINS = _BACKEND_DIR / "app" / "domains"
_VOCABULARY = _BACKEND_DIR / "docs" / "code-vocabulary.md"
_PYPROJECT = _BACKEND_DIR / "pyproject.toml"

_CENSUS_ROW = re.compile(r"^\|\s*`(?P<key>[a-z_]+)`\s*\|\s*(?P<value>\d+)\s*\|")


def _application_files() -> list[Path]:
    return sorted(_DOMAINS.glob("*/application/**/*.py"))


def _protocols(path: Path) -> list[ast.ClassDef]:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    return [
        node
        for node in tree.body
        if isinstance(node, ast.ClassDef)
        and any(isinstance(base, ast.Name) and base.id == "Protocol" for base in node.bases)
    ]


def _protocol_names_by_suffix() -> dict[str, int]:
    """Application protocols bucketed by the suffix that names their role."""
    counts = {"store": 0, "reader": 0, "port": 0, "persistence": 0, "bare": 0}
    for path in _application_files():
        for protocol in _protocols(path):
            name = protocol.name
            if name.endswith("Store"):
                counts["store"] += 1
            elif name.endswith("Reader"):
                counts["reader"] += 1
            elif name.endswith("Port"):
                counts["port"] += 1
            elif name.endswith("Persistence"):
                counts["persistence"] += 1
            else:
                counts["bare"] += 1
    return counts


def _port_suffixed_class_names() -> set[str]:
    names: set[str] = set()
    for path in (_BACKEND_DIR / "app").rglob("*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        names.update(
            node.name
            for node in ast.walk(tree)
            if isinstance(node, ast.ClassDef) and node.name.endswith("Port")
        )
    return names


def _port_suffix_reach() -> tuple[int, int]:
    """(references, files) for every `Port`-suffixed name across production and harness trees."""
    names = _port_suffixed_class_names()
    if not names:
        return 0, 0
    pattern = re.compile(r"\b(?:" + "|".join(re.escape(name) for name in names) + r")\b")
    references = 0
    files = 0
    roots = ("app", "tests", "scripts", "experiments")
    for root in roots:
        for path in (_BACKEND_DIR / root).rglob("*.py"):
            hits = len(pattern.findall(path.read_text(encoding="utf-8")))
            if hits:
                references += hits
                files += 1
    return references, files


def _port_modules() -> tuple[int, int]:
    """(total port modules, those that are the banned domain-wide bucket).

    A capability-local `<capability>_ports.py` sits beside its callers and is allowed. A bare
    `ports.py` under a domain's `application/` is the sorting bucket the rules forbid.
    """
    total = sorted((_DOMAINS).rglob("*ports.py"))
    domain_wide = [path for path in total if path.name == "ports.py"]
    return len(total), len(domain_wide)


def _contract_exemptions(name: str) -> int:
    config = tomllib.loads(_PYPROJECT.read_text(encoding="utf-8"))
    for contract in config["tool"]["importlinter"]["contracts"]:
        if contract["name"] == name:
            return len(contract.get("ignore_imports", []))
    raise AssertionError(f"no import-linter contract named {name!r}")


def census() -> dict[str, int]:
    """Every number `code-vocabulary.md` states about the current tree."""
    protocols = _protocol_names_by_suffix()
    port_references, port_files = _port_suffix_reach()
    port_modules, domain_wide_port_modules = _port_modules()
    return {
        "store_protocols": protocols["store"],
        "reader_protocols": protocols["reader"],
        "bare_name_protocols": protocols["bare"],
        "port_suffixed_names": len(_port_suffixed_class_names()),
        "port_suffixed_references": port_references,
        "port_suffixed_files": port_files,
        "persistence_suffixed_protocols": protocols["persistence"],
        "port_modules": port_modules,
        "domain_wide_port_modules": domain_wide_port_modules,
        "store_to_use_case_orm_exemptions": _contract_exemptions(
            "application does not import infrastructure directly"
        ),
        "use_case_to_transport_exemptions": _contract_exemptions(
            "application does not import api transport"
        ),
    }


def _documented_census() -> dict[str, int]:
    rows = (_CENSUS_ROW.match(line) for line in _VOCABULARY.read_text(encoding="utf-8").splitlines())
    return {row["key"]: int(row["value"]) for row in rows if row is not None}


def test_the_vocabulary_documents_every_measured_count() -> None:
    assert set(_documented_census()) == set(census())


def test_documented_counts_match_the_tree() -> None:
    assert _documented_census() == census()


@pytest.mark.parametrize(
    "key",
    ["port_suffixed_names", "persistence_suffixed_protocols", "domain_wide_port_modules"],
)
def test_the_named_gaps_only_ever_shrink(key: str) -> None:
    """The three rows with a rename pending. Each is a ceiling, not a target."""
    ceilings = {
        "port_suffixed_names": 8,
        "persistence_suffixed_protocols": 1,
        "domain_wide_port_modules": 2,
    }
    assert census()[key] <= ceilings[key]
