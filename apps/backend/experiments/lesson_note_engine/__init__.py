"""Compare the lesson note's own generator with the content engine writing the same note.

Run from ``apps/backend``::

    uv run python -m experiments.lesson_note_engine.run --label pre

Both arms write every step of each lesson in ``frozen_set.json`` from the plan's fields only,
on the generator model. The engine arm runs the real MCP server and writer in a transaction
that is rolled back, so nothing it stores outlives the run. Both notes render through
``NoteStepDraft.as_markdown``, so a reviewer compares what was written, never its layout.
The run folder holds the blinded review sheet and, apart from it, the key.
"""
