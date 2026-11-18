.PHONY: quality lint types imports test

quality: lint types imports test

lint:
	uv run ruff check .
	uv run ruff format --check .

types:
	uv run mypy

# The DSPy programs import nothing from the app, its database or its web stack.
imports:
	uv run lint-imports

test:
	uv run pytest -q
