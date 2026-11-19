"""``calm draft``: a new material's plugin folder, drafted by a model from a description.

calm draft <name> --describe TEXT --model ID [--into DIR]
"""

from __future__ import annotations

import argparse
from pathlib import Path

from calm.cli.plugin_commands import write_new_plugin

from calm_dspy.cli.models import language_model, with_model_transport
from calm_dspy.plugin_drafting import MaterialDrafter


def add_draft_command(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    draft = commands.add_parser("draft", help="draft a new material's plugin with a model")
    draft.add_argument("name", help="the material's name: lowercase words joined by hyphens")
    draft.add_argument("--describe", required=True, help="what the material is")
    draft.add_argument("--model", required=True, help="the model that drafts it")
    draft.add_argument("--into", type=Path, help="the folder to write (default: ./<name>)")
    draft.set_defaults(run=with_model_transport(_draft))


def _draft(args: argparse.Namespace) -> int:
    drafted = MaterialDrafter(lm=language_model(args.model)).draft(args.name, args.describe)
    folder = args.into or Path(args.name)
    return write_new_plugin(folder, drafted.new, drafted.problems, drafted=True)
