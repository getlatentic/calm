"""Hold the code to the debt ceilings in `scripts/code_vocabulary_census.py`.

Each ceiling equals the current count, the way each import-exemption list has an exact size.
A regression fails `test_debt_never_rises`; a cleanup fails `test_ceiling_is_not_stale` until
the same change lowers the ceiling. Population counts grow with the product and are never
asserted.
"""

from __future__ import annotations

import pytest

from scripts.code_vocabulary_census import (
    DEBT,
    GRANDFATHERED_PORT_BUCKETS,
    POPULATION_KEYS,
    census,
    domain_wide_port_buckets,
    port_modules,
)

pytestmark = pytest.mark.architecture


def test_every_row_is_either_debt_or_population_and_never_both() -> None:
    """Debt is asserted and population is not, so a new row may not land unclassified."""
    debt, population = set(DEBT), set(POPULATION_KEYS)
    assert debt | population == set(census()), "a census row is neither debt nor population"
    assert debt & population == set(), "a census row is declared both debt and population"


@pytest.mark.parametrize("key", sorted(DEBT))
def test_debt_never_rises(key: str) -> None:
    measured = census()[key]
    assert measured <= DEBT[key].ceiling, (
        f"{key} rose to {measured} (ceiling {DEBT[key].ceiling}). "
        "Lower it in the tree, or argue the ceiling up in this change."
    )


@pytest.mark.parametrize("key", sorted(DEBT))
def test_ceiling_is_not_stale(key: str) -> None:
    """A beaten ceiling is lowered in the change that beat it, so it never reads as current."""
    assert census()[key] == DEBT[key].ceiling, (
        f"{key} fell to {census()[key]}. Lower its ceiling in `DEBT` to match."
    )


def test_only_the_grandfathered_domain_wide_port_buckets_exist() -> None:
    """`<capability>_ports.py` is the shape; a bare `ports.py` is scoped to a whole domain."""
    assert domain_wide_port_buckets() <= GRANDFATHERED_PORT_BUCKETS, (
        "a new domain-wide `ports.py` appeared. Name it for the capability whose ports it "
        "declares — `launch_ports.py`, `rating_ports.py` — and put it beside its callers."
    )


def test_every_other_port_module_names_its_capability() -> None:
    named = [
        path.name
        for path in port_modules()
        if path.name != "ports.py" and not path.name.endswith("_ports.py")
    ]
    assert named == []
