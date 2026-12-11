"""Runs grouped by label, each measure as its median, side by side in one table."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from statistics import median

from scripts.benchmark.runs import Run

Measure = Callable[[Run], float | None]

ROLES = ("lesson_agent", "checker")


def _written(role: str) -> Measure:
    def written(run: Run) -> float | None:
        tokens = run.by_role.get(role)
        return float(tokens.output + tokens.reasoning) if tokens else 0.0

    return written


def _calls(role: str) -> Measure:
    def calls(run: Run) -> float | None:
        tokens = run.by_role.get(role)
        return float(tokens.calls) if tokens else 0.0

    return calls


def _cache_share(role: str) -> Measure:
    def share(run: Run) -> float | None:
        tokens = run.by_role.get(role)
        read = tokens.cache_share() if tokens else None
        return None if read is None else 100 * read

    return share


def _cache_misses(role: str) -> Measure:
    def misses(run: Run) -> float | None:
        tokens = run.by_role.get(role)
        return float(tokens.cache_misses) if tokens else 0.0

    return misses


def _tool(name: str) -> Measure:
    return lambda run: float(run.tools.get(name, 0))


#: Each row of the table: its name, and how it is read from one run.
MEASURES: list[tuple[str, Measure]] = [
    ("cost ($)", Run.cost),
    ("seconds", lambda run: run.seconds),
    *[(f"{role} calls", _calls(role)) for role in ROLES],
    *[(f"{role} tokens written", _written(role)) for role in ROLES],
    *[(f"{role} prompt read from cache (%)", _cache_share(role)) for role in ROLES],
    *[(f"{role} cache misses", _cache_misses(role)) for role in ROLES],
    ("add_part", _tool("add_part")),
    ("revise_part", _tool("revise_part")),
    ("check_parts", _tool("check_parts")),
    ("tool errors", lambda run: float(run.tool_errors)),
]


def median_of(runs: Sequence[Run], measure: Measure) -> float | None:
    values = [v for v in (measure(run) for run in runs) if v is not None]
    return median(values) if values else None


def _cell(name: str, value: float | None) -> str:
    if value is None:
        return "-"
    if name.startswith("cost"):
        return f"{value:.3f}"
    return f"{value:,.0f}" if value == int(value) else f"{value:,.1f}"


def table(runs: Sequence[Run]) -> str:
    """A markdown table: one column per label, medians of each measure, made / runs on top."""
    labels = list(dict.fromkeys(run.label for run in runs))
    groups = {label: [run for run in runs if run.label == label] for label in labels}
    lines = [
        "| median | " + " | ".join(labels) + " |",
        "|---|" + "---|" * len(labels),
        "| made / runs | "
        + " | ".join(
            f"{sum(r.outcome == 'made' for r in group)} / {len(group)}" for group in groups.values()
        )
        + " |",
    ]
    lines += [
        f"| {name} | "
        + " | ".join(_cell(name, median_of(group, measure)) for group in groups.values())
        + " |"
        for name, measure in MEASURES
    ]
    return "\n".join(lines)
