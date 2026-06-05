# Backend quality gate. Run `make quality` for the full suite, or any single
# target (e.g. `make complexity`) in isolation. Everything runs through `uv run`
# so the pinned dev-dependency versions are used — never a global install.
#
# A small stack of focused tools, each catching a different class of problem:
#   ruff      style, bugs, bad patterns, import hygiene, annotations
#   radon     cyclomatic complexity + maintainability index (reporting)
#   xenon     fails the build when complexity exceeds the threshold (gate)
#   mypy      type-level mistakes (deeper than ty)
#   coverage  branch coverage — which risky paths are actually tested
#   bandit    common security smells
#   vulture   dead code

.PHONY: quality lint format complexity metrics types coverage security deadcode

quality: lint complexity types coverage security deadcode

lint:
	uv run ruff check .
	uv run ruff format --check .

format:
	uv run ruff format .

# Reporting view of complexity + maintainability (does not fail the build).
metrics:
	uv run radon cc app -a -s
	uv run radon mi app -s

# Gate: no single block worse than rank B (>10 == C); module + repo averages capped.
# Currently RED on purpose — it is the burn-down target (see docs/audit.md).
complexity:
	uv run xenon app --max-absolute B --max-modules B --max-average A

types:
	uv run mypy

coverage:
	uv run coverage run --branch -m pytest
	uv run coverage report -m

security:
	uv run bandit -r app -q

deadcode:
	uv run vulture
