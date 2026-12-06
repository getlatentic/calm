"""The ``--pipeline`` option the generating harnesses share."""

from __future__ import annotations

import argparse

from calm.revision_note.domain.pipeline import CURRENT_PIPELINE, ReviewPackPipeline


def add_pipeline_argument(parser: argparse.ArgumentParser) -> None:
    """Which frozen version of the generation code a run sends its prompts through."""
    parser.add_argument(
        "--pipeline",
        default=CURRENT_PIPELINE.value,
        choices=[version.value for version in ReviewPackPipeline],
        help=(
            "the generation code version: 2026-08-25 wrote Part 1, 2026-09-02 wrote Part 2's "
            f"P1 (default {CURRENT_PIPELINE.value})"
        ),
    )
