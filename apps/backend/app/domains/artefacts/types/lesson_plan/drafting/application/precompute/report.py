from __future__ import annotations

from collections.abc import Sequence

from app.domains.artefacts.types.lesson_plan.drafting.application.precompute.types import (
    KCPlanningResult,
    PlanningQualityRow,
)


def render_infrastructure_quality_report(
    results: Sequence[KCPlanningResult | PlanningQualityRow],
) -> str:
    valid = sum(1 for result in results if not result.violations)
    warnings = sum(
        1
        for result in results
        if result.violations
        and all(violation.severity != "error" for violation in result.violations)
    )
    errors = len(results) - valid - warnings
    violation_counts: dict[str, int] = {}
    invalid_entries: list[tuple[str, str | None]] = []

    for result in results:
        if result.violations:
            invalid_entries.append(
                (
                    getattr(result, "subtopic_id", "unknown"),
                    result.violations[0].message if result.violations else None,
                )
            )
        for violation in result.violations:
            violation_counts[violation.code] = violation_counts.get(violation.code, 0) + 1

    lines = [
        "Infrastructure Quality Report",
        "=============================",
        f"Subtopics processed:     {len(results)}",
        f"  Valid:                {valid}",
        f"  With warnings:        {warnings}",
        f"  With errors:          {errors}",
        "",
        "Common violations:",
    ]
    if not violation_counts:
        lines.append("  - none")
    else:
        for code, count in sorted(violation_counts.items(), key=lambda item: (-item[1], item[0])):
            lines.append(f"  - {code}: {count}")
    if invalid_entries:
        lines.extend(["", "Subtopics needing review:"])
        for subtopic_id, reason in invalid_entries:
            lines.append(f"  - {subtopic_id}")
            if reason:
                lines.append(f"    Reason: {reason}")
    return "\n".join(lines)
