"""``calm write``: one material for a lesson, written by the engine with a plugin's spec.

calm write slide-deck plan.json --note materials/lesson-note.json --model ... --out deck.json

The types are the installed materials' plugins, or the plugin folders given with ``--plugin``.
The writer fills the draft one part per unit through the same tools the app's writer uses, a
second reader checks each part, and the plugin's checks run where an installed server has them.
The file written holds the content, and the checks that could not run here: those only the app
serves, such as one that reads the lesson's data.
"""

from __future__ import annotations

import argparse
import asyncio
from pathlib import Path

from calm.cli.files import read_object, write_object
from calm.engine.from_files import run_from_files
from calm.engine.loop import Engine, Request
from calm.engine.materials import installed_materials
from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.plugins.plugin import Plugin
from calm.plugins.problems import Severity
from calm.plugins.reader import read_plugins

from calm_dspy.cli.models import language_model, with_model_transport
from calm_dspy.engine.checker import PartChecker
from calm_dspy.engine.writer import EngineWriter


def add_write_command(commands: argparse._SubParsersAction[argparse.ArgumentParser]) -> None:
    write = commands.add_parser("write", help="write one material for a lesson with its plugin")
    write.add_argument("type", help="the content type, such as slide-deck")
    write.add_argument("plan", type=Path, help="the plan, as calm plan writes it")
    write.add_argument("--note", type=Path, help="the lesson note, as calm materials writes it")
    write.add_argument(
        "--plugin",
        type=Path,
        action="append",
        help="a plugin folder to write with; the installed materials' plugins when none is given",
    )
    write.add_argument("--model", required=True, help="a LiteLLM model id, e.g. openai/gpt-4o")
    write.add_argument("--out", type=Path, required=True, help="the JSON file to write")
    write.add_argument("--log", type=Path, help="write every model call to this JSON Lines file")
    write.set_defaults(run=with_model_transport(_write))


def _write(args: argparse.Namespace) -> int:
    written = asyncio.run(write_material(args))
    write_object(args.out, written)
    print(args.out)
    return 0


async def write_material(args: argparse.Namespace) -> JsonObject:
    """The material written for the plan, and the plugin tools that could not run."""
    installed = installed_materials()
    folders = args.plugin or [folder for found in installed for folder in found.plugins]
    run = run_from_files(
        _plugins(folders),
        SessionPlanView.model_validate(read_object(args.plan)),
        _note_sections(args.note),
        [found.server for found in installed],
    )
    lm = language_model(args.model, log=args.log)
    engine = Engine(
        run.server, lambda: EngineWriter(lm), lambda: PartChecker(lm), externals=run.externals
    )
    built = await engine.build(Request(type=args.type, plan_version_id=run.plan_version_id))
    return {
        "type": args.type,
        "content": built.content,
        "not_run": [*run.tools.not_run],
        "summary": built.summary,
    }


def _plugins(folders: list[Path]) -> list[Plugin]:
    plugins: list[Plugin] = []
    for folder in folders:
        found, problems = read_plugins(folder)
        errors = [problem for problem in problems if problem.severity is Severity.ERROR]
        if errors:
            raise SystemExit(f"{folder}: " + "; ".join(str(problem) for problem in errors))
        plugins += found
    return plugins


def _note_sections(path: Path | None) -> dict[str, str]:
    """The lesson note's text by plan step, as ``calm materials`` writes the note."""
    if path is None:
        return {}
    sections = read_object(path).get("sections")
    return {
        str(section["step_id"]): str(section["body"])
        for section in (sections if isinstance(sections, list) else [])
        if isinstance(section, dict) and "step_id" in section and "body" in section
    }
