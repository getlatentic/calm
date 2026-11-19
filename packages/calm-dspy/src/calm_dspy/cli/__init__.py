"""The ``calm`` commands that run the DSPy programs, added to the core's command.

calm plan       a lesson's scope, curriculum and textbook  -> plan.json
calm materials  plan.json and the textbook                 -> lesson-note.json, revision-note.json
calm notes      the materials and the class test's answers -> notes/<learner>.json
calm draft      a description of a new material            -> its plugin folder
calm write      a plan and a material's plugin              -> that material, written by the engine
"""

from __future__ import annotations

import argparse

from calm_dspy.cli.draft_command import add_draft_command
from calm_dspy.cli.lesson_commands import add_lesson_commands
from calm_dspy.cli.notes_command import add_notes_command
from calm_dspy.cli.write_command import add_write_command


def add_commands(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    add_lesson_commands(commands)
    add_notes_command(commands)
    add_draft_command(commands)
    add_write_command(commands)
