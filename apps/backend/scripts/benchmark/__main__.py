"""Run the lesson chat benchmark, or show its results.

    python -m scripts.benchmark save var/benchmarks/start.sql
    python -m scripts.benchmark run --cases scripts/benchmark/cases.json --label baseline \\
        --repeats 3 --restore var/benchmarks/start.sql --token-file ~/.calm-bench.token
    python -m scripts.benchmark table

``run`` drives the backend at ``--base-url`` over HTTP and reads what it stored from the database
``DATABASE_URL`` names, so both must be the backend's own. Every run spends model tokens.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import signal
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING

from dotenv import load_dotenv

if TYPE_CHECKING:
    import httpx

    from scripts.benchmark.runs import Run

RESULTS = Path("var/benchmarks/runs.jsonl")


@dataclass(frozen=True)
class Case:
    name: str
    lesson_id: str
    ask: str


def _cases(path: Path) -> list[Case]:
    return [Case(**case) for case in json.loads(path.read_text(encoding="utf-8"))]


async def _run(args: argparse.Namespace) -> None:
    from scripts.benchmark import chat_api

    token = Path(args.token_file).expanduser().read_text(encoding="utf-8").strip()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    # A stopped runner cancels its run, which stops the chat's turn; it is not killed mid-restore.
    running = asyncio.current_task()
    if running is not None:
        asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, running.cancel)
    async with chat_api.client(args.base_url, token) as http:
        for case in _cases(args.cases):
            if args.case and case.name not in args.case:
                continue
            for repeat in range(1, args.repeats + 1):
                run = await _one(http, case, repeat, args)
                with args.out.open("a", encoding="utf-8") as out:
                    out.write(json.dumps(run.as_json()) + "\n")
                cost = "-" if run.cost() is None else f"${run.cost():.3f}"
                print(f"{case.name} #{repeat}: {run.outcome}, {cost}, {run.seconds}s", flush=True)


async def _one(http: httpx.AsyncClient, case: Case, repeat: int, args: argparse.Namespace) -> Run:
    """One ask to a new chat, from the saved database when there is one, as measured."""
    from scripts.benchmark import chat_api, records, snapshot
    from scripts.benchmark.runs import drafts_worked_on, measured

    if args.restore is not None:
        snapshot.restore(args.restore)
    chat_id = await chat_api.new_chat(http, case.lesson_id)
    await chat_api.ask(http, case.lesson_id, chat_id, case.ask)
    try:
        await chat_api.turn_ended(http, case.lesson_id, chat_id, args.turn_minutes * 60)
    except asyncio.CancelledError:
        # A turn left running would write into the database the next run restores.
        await asyncio.shield(chat_api.stop(http, case.lesson_id, chat_id))
        raise
    events = records.chat_events(chat_id)
    usage = records.usage_of({chat_id, *drafts_worked_on(events)})
    return measured(case.name, repeat, args.label, chat_id, events, usage)


def _table(args: argparse.Namespace) -> None:
    from scripts.benchmark.runs import Run
    from scripts.benchmark.summary import table

    lines = args.file.read_text(encoding="utf-8").splitlines()
    runs = [Run.from_json(json.loads(line)) for line in lines if line.strip()]
    print(table([run for run in runs if not args.label or run.label in args.label]))


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m scripts.benchmark")
    commands = parser.add_subparsers(dest="command", required=True)
    save = commands.add_parser("save", help="save the database the runs start from")
    save.add_argument("path", type=Path)
    run = commands.add_parser("run", help="send each case's ask to a new chat, and measure it")
    run.add_argument("--cases", type=Path, required=True)
    run.add_argument(
        "--case", action="append", help="run only this case; give one per parallel backend"
    )
    run.add_argument("--label", required=True, help="what this run set tests, e.g. baseline")
    run.add_argument("--repeats", type=int, default=3)
    run.add_argument("--restore", type=Path, help="a saved database to put back before each run")
    run.add_argument(
        "--token-file", required=True, help="a file holding the teacher's bearer token"
    )
    run.add_argument("--base-url", default="http://127.0.0.1:8012")
    run.add_argument("--turn-minutes", type=float, default=30)
    run.add_argument("--out", type=Path, default=RESULTS)
    shown = commands.add_parser("table", help="medians of each label, side by side")
    shown.add_argument("--file", type=Path, default=RESULTS)
    shown.add_argument("--label", action="append")
    return parser


def main() -> None:
    load_dotenv(".env", override=False)
    args = _parser().parse_args()
    if args.command == "save":
        from scripts.benchmark import snapshot

        snapshot.save(args.path)
    elif args.command == "run":
        asyncio.run(_run(args))
    else:
        _table(args)


if __name__ == "__main__":
    main()
