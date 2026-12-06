"""Count the code shapes `docs/application-boundaries.md` names, and the debt against its names.

Two kinds of count, with opposite treatment.

**Debt** counts what the code has not finished renaming or unpicking. Each trends to zero, so
it has a ceiling that equals the current count: a regression raises it above the ceiling, and a
cleanup leaves the ceiling stale until the same change lowers it.
``tests/test_code_vocabulary_census.py`` fails in both cases.

**Population** counts how many Stores, Readers and port modules exist. These grow with the
product and have no target, so they are printed and never asserted.

Print the census with ``uv run python -m scripts.code_vocabulary_census``.
"""

from __future__ import annotations

import ast
import re
from collections import defaultdict
from dataclasses import dataclass
from functools import cache
from pathlib import Path

import tomllib

from scripts.layer_paths import BACKEND_DIR, DOMAINS, application_files

PYPROJECT = BACKEND_DIR / "pyproject.toml"


@dataclass(frozen=True)
class Debt:
    """A count that must fall to zero, its ceiling, and the change that removes it."""

    ceiling: int
    removed_by: str


# Lower a ceiling in the change that lowers its count; never raise one.
DEBT = {
    "port_suffixed_names": Debt(6, "drop the `Port` suffix"),
    "port_suffixed_references": Debt(47, "drop the `Port` suffix"),
    "port_suffixed_files": Debt(15, "drop the `Port` suffix"),
    "persistence_suffixed_protocols": Debt(1, "name `UserOnboardingPersistence` for what it does"),
    "domain_wide_port_modules": Debt(2, "name each port module for its capability"),
    "application_to_infrastructure_exemptions": Debt(
        93, "bind the remaining leaf-domain services to stores"
    ),
    "application_to_transport_exemptions": Debt(
        11, "give the read-side services their own application records"
    ),
    # A floor, not a total: a return type containing `Any` can hide an ORM row.
    "application_signatures_returning_orm": Debt(
        274, "application callables return application records"
    ),
    "duplicated_reader_signatures": Debt(15, "share the repeated read signatures"),
    "artefact_types_under_a_sorting_dir": Debt(2, "name each artefact kind directly"),
}

# Counts that track the product's size. Regenerated, never asserted.
POPULATION_KEYS = (
    "store_protocols",
    "reader_protocols",
    "bare_name_protocols",
    "port_modules",
)

# The two domain-wide `ports.py` buckets that predate the rule. No third may appear.
GRANDFATHERED_PORT_BUCKETS = {
    "artefacts/core/application/ports.py",
    "artefacts/types/lesson_plan/application/ports.py",
}


def _python_files(root: Path) -> list[Path]:
    return sorted(root.rglob("*.py"))


@cache
def _parse(path: Path) -> ast.Module:
    return ast.parse(path.read_text(encoding="utf-8"), filename=str(path))


def _protocols(tree: ast.Module) -> list[ast.ClassDef]:
    return [
        node
        for node in tree.body
        if isinstance(node, ast.ClassDef)
        and any(isinstance(base, ast.Name) and base.id == "Protocol" for base in node.bases)
    ]


def _protocols_by_suffix() -> dict[str, int]:
    counts = {"store": 0, "reader": 0, "port": 0, "persistence": 0, "bare": 0}
    suffixes = (("Store", "store"), ("Reader", "reader"), ("Port", "port"))
    for path in application_files():
        for protocol in _protocols(_parse(path)):
            bucket = next(
                (key for suffix, key in suffixes if protocol.name.endswith(suffix)),
                "persistence" if protocol.name.endswith("Persistence") else "bare",
            )
            counts[bucket] += 1
    return counts


def orm_model_names() -> set[str]:
    """Every SQLAlchemy model class name, from the `models` modules that may define them."""
    names: set[str] = set()
    for path in _python_files(BACKEND_DIR / "src" / "app"):
        if "models" not in path.parts and path.stem != "models":
            continue
        names.update(node.name for node in ast.walk(_parse(path)) if isinstance(node, ast.ClassDef))
    return names


def _names_pattern(names: set[str]) -> re.Pattern[str] | None:
    if not names:
        return None
    return re.compile(r"\b(?:" + "|".join(re.escape(name) for name in sorted(names)) + r")\b")


def application_signatures_returning_orm() -> int:
    """Public application callables that hand an ORM row outward.

    This is the outward crossing that matters. `api/` not importing a model module does not
    establish that no ORM row reaches transport: a route can consume one through duck typing
    without naming its class. The return annotation is where the crossing is visible.
    """
    pattern = _names_pattern(orm_model_names())
    if pattern is None:
        return 0
    total = 0
    for path in application_files():
        for node in ast.walk(_parse(path)):
            if not isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
                continue
            if node.name.startswith("_") or node.returns is None:
                continue
            if pattern.search(ast.unparse(node.returns)):
                total += 1
    return total


def duplicated_reader_signatures() -> int:
    """Read signatures repeated verbatim across three or more readers in one domain.

    Exact method name and identical return annotation only. Overlaps that need judgment are
    left to review; this catches the literal copy that says two operations wanted one
    capability package.
    """
    shared: defaultdict[tuple[str, str, str], set[str]] = defaultdict(set)
    for path in application_files():
        domain = path.relative_to(DOMAINS).parts[0]
        for protocol in _protocols(_parse(path)):
            if not protocol.name.endswith("Reader"):
                continue
            for member in protocol.body:
                if not isinstance(member, ast.FunctionDef | ast.AsyncFunctionDef):
                    continue
                if member.name.startswith("_"):
                    continue
                returns = ast.unparse(member.returns) if member.returns else "None"
                shared[(domain, member.name, returns)].add(protocol.name)
    return sum(1 for readers in shared.values() if len(readers) >= 3)


def port_suffixed_class_names() -> set[str]:
    return {
        node.name
        for path in _python_files(BACKEND_DIR / "src" / "app")
        for node in ast.walk(_parse(path))
        if isinstance(node, ast.ClassDef) and node.name.endswith("Port")
    }


def _port_suffix_reach() -> tuple[int, int]:
    pattern = _names_pattern(port_suffixed_class_names())
    if pattern is None:
        return 0, 0
    references = 0
    files = 0
    for root in ("src/app", "tests", "scripts", "research"):
        for path in _python_files(BACKEND_DIR / root):
            hits = len(pattern.findall(path.read_text(encoding="utf-8")))
            if hits:
                references += hits
                files += 1
    return references, files


def artefact_types_under_a_sorting_dir() -> list[str]:
    """Artefact-type packages filed under a `types/` directory rather than named directly.

    `types/` sorts siblings by what they are instead of naming what they do, which is the
    directory form of a `services/` bucket. The target is `artefacts/<type>/`.
    """
    sorting_dir = DOMAINS / "artefacts" / "types"
    if not sorting_dir.is_dir():
        return []
    return sorted(
        path.name
        for path in sorting_dir.iterdir()
        if path.is_dir() and (path / "__init__.py").exists()
    )


def port_modules() -> list[Path]:
    return sorted(DOMAINS.rglob("*ports.py"))


def domain_wide_port_buckets() -> set[str]:
    """Port modules named exactly `ports.py` — scoped to a domain rather than a capability."""
    return {str(path.relative_to(DOMAINS)) for path in port_modules() if path.name == "ports.py"}


def _contract_exemptions(name: str) -> int:
    config = tomllib.loads(PYPROJECT.read_text(encoding="utf-8"))
    for contract in config["tool"]["importlinter"]["contracts"]:
        if contract["name"] == name:
            return len(contract.get("ignore_imports", []))
    raise AssertionError(f"no import-linter contract named {name!r}")


@cache
def _measured() -> tuple[tuple[str, int], ...]:
    protocols = _protocols_by_suffix()
    references, files = _port_suffix_reach()
    counts = {
        "store_protocols": protocols["store"],
        "reader_protocols": protocols["reader"],
        "bare_name_protocols": protocols["bare"],
        "port_modules": len(port_modules()),
        "port_suffixed_names": len(port_suffixed_class_names()),
        "port_suffixed_references": references,
        "port_suffixed_files": files,
        "persistence_suffixed_protocols": protocols["persistence"],
        "domain_wide_port_modules": len(domain_wide_port_buckets()),
        "application_to_infrastructure_exemptions": _contract_exemptions(
            "application does not import infrastructure directly"
        ),
        "application_to_transport_exemptions": _contract_exemptions(
            "application does not import api transport"
        ),
        "application_signatures_returning_orm": application_signatures_returning_orm(),
        "duplicated_reader_signatures": duplicated_reader_signatures(),
        "artefact_types_under_a_sorting_dir": len(artefact_types_under_a_sorting_dir()),
    }
    return tuple(counts.items())


def census() -> dict[str, int]:
    """Every debt and population count of the current tree."""
    return dict(_measured())


def main() -> None:
    for key, value in census().items():
        debt = DEBT.get(key)
        marker = f"  (ceiling {debt.ceiling})" if debt is not None else "  (population)"
        print(f"{key:44} {value:>5}{marker}")


if __name__ == "__main__":
    main()
