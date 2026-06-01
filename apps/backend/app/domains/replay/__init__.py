"""Replay domain: a DB-persisted log of every LLM generation.

Each LM call made anywhere in the app is recorded (cross-cuttingly, via a DSPy
callback) to the ``generation_events`` table together with the app context that
was active when it ran. This lets the offline generation be *replayed* during the
presentation — showing the pipeline producing lesson plans, diagnostics and study
packs without paying the live LLM latency — and doubles as additional research
data. It replaces mlflow's tracking role with durable, queryable rows.
"""
