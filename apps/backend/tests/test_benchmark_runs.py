"""A benchmark run is measured from its chat's events and its calls' usage rows."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from scripts.benchmark.runs import Event, Run, Tokens, Usage, drafts_worked_on, measured
from scripts.benchmark.snapshot import wait_until_quiet
from scripts.benchmark.summary import table

ERGO = "openai/global.amazon.ergo-1.0"
DEEPSEEK = "openai/deepseek-v4-flash"
START = datetime(2026, 12, 10, 18, 36, tzinfo=UTC)


def _at(seconds: int) -> datetime:
    return START + timedelta(seconds=seconds)


def _events(end: Event) -> list[Event]:
    return [
        Event("user_message", {"text": "Make the slides"}, _at(0)),
        Event("tool", {"tool": "add_part", "status": "completed", "draft_id": "CDR-1"}, _at(10)),
        Event("tool", {"tool": "revise_part", "status": "error", "draft_id": "CDR-1"}, _at(20)),
        Event("tool", {"tool": "check_parts", "status": "completed", "draft_id": "CDR-1"}, _at(30)),
        end,
    ]


def _usage() -> list[Usage]:
    agent = {"input": 4, "output": 100, "reasoning": 900, "cache": {"read": 1_000, "write": 50}}
    return [
        Usage(ERGO, "lesson_agent", agent),
        Usage(ERGO, "lesson_agent", agent),
        Usage(ERGO, "checker", {"input": 2_000, "output": 30, "reasoning": 70}),
    ]


def test_a_run_counts_tokens_by_role_tools_by_name_and_its_time() -> None:
    done = Event("turn_done", {"made": [{"content_id": "AT-1", "version": 1}]}, _at(840))

    run = measured("slides", 1, "baseline", "RVT-1", _events(done), _usage())

    assert run.outcome == "made"
    assert run.seconds == 840
    assert run.tools == {"add_part": 1, "revise_part": 1, "check_parts": 1}
    assert run.tool_errors == 1
    assert run.by_role["lesson_agent"] == Tokens(2, 8, 2_000, 100, 200, 1_800)
    assert run.by_role["checker"].calls == 1


def test_a_runs_cost_bills_reasoning_as_output_and_cached_reads_cheaply() -> None:
    done = Event("turn_done", {"made": []}, _at(60))

    run = measured("slides", 1, "baseline", "RVT-1", _events(done), _usage())

    # Ergo: $1 input, $0.03 cache read, $1.25 cache write, $3 output, per million tokens.
    agent = 8 * 1.00 + 2_000 * 0.03 + 100 * 1.25 + 2_000 * 3.00
    checker = 2_000 * 1.00 + 100 * 3.00
    assert run.cost() == pytest.approx((agent + checker) / 1_000_000)
    assert run.outcome == "nothing_made"


def test_each_call_is_priced_by_the_model_that_made_it() -> None:
    done = Event("turn_done", {"made": []}, _at(60))
    calls = [
        Usage(ERGO, "lesson_agent", {"input": 1_000, "output": 100}),
        Usage(DEEPSEEK, "checker", {"input": 1_000, "output": 100}),
    ]

    run = measured("slides", 1, "reviewer", "RVT-1", _events(done), calls)

    # DeepSeek: $0.15 input, $0.60 output, per million tokens.
    agent, checker = 1_000 * 1.00 + 100 * 3.00, 1_000 * 0.15 + 100 * 0.60
    assert run.cost() == pytest.approx((agent + checker) / 1_000_000)


def test_a_run_with_a_model_that_has_no_price_has_no_cost() -> None:
    done = Event("turn_done", {"made": []}, _at(60))
    calls = [*_usage(), Usage("openai/unpriced", "checker", {"input": 1})]

    assert measured("slides", 1, "x", "RVT-1", _events(done), calls).cost() is None


def test_a_run_whose_turn_never_ended_timed_out() -> None:
    run = measured("slides", 1, "baseline", "RVT-1", _events(Event("thinking", {}, _at(5))), [])

    assert (run.outcome, run.seconds) == ("timed_out", None)


def test_the_second_readers_calls_are_found_by_the_drafts_the_chat_worked_on() -> None:
    assert drafts_worked_on(_events(Event("turn_done", {}, _at(1)))) == {"CDR-1"}


def test_a_run_reads_back_as_it_was_written() -> None:
    run = measured("slides", 2, "low", "RVT-1", _events(Event("turn_failed", {}, _at(9))), _usage())

    assert Run.from_json(run.as_json()) == run
    assert run.outcome == "failed"


def test_the_table_puts_each_label_in_its_own_column() -> None:
    made = Event("turn_done", {"made": [{"content_id": "AT-1"}]}, _at(100))
    runs = [
        measured("slides", 1, "baseline", "RVT-1", _events(made), _usage()),
        measured("slides", 1, "low", "RVT-2", _events(Event("turn_failed", {}, _at(9))), []),
    ]

    lines = table(runs).splitlines()

    assert lines[0] == "| median | baseline | low |"
    assert lines[2] == "| made / runs | 1 / 1 | 0 / 1 |"
    assert "| revise_part | 1 | 1 |" in lines
    assert lines[3].startswith("| cost ($) | 0.0")


class _Clock:
    """A clock that moves only when the code under test sleeps."""

    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.now += seconds


def test_the_restore_waits_until_the_backend_has_run_nothing_for_the_quiet_time() -> None:
    clock = _Clock()
    busy_until = 4.0
    wait_until_quiet(lambda: int(clock.now < busy_until), quiet=3.0, clock=clock, sleep=clock.sleep)
    assert clock.now >= busy_until + 3.0


def test_a_backend_still_busy_after_the_timeout_stops_the_restore() -> None:
    clock = _Clock()
    with pytest.raises(TimeoutError):
        wait_until_quiet(lambda: 1, quiet=3.0, timeout=10.0, clock=clock, sleep=clock.sleep)


def test_a_run_counts_the_calls_that_lost_the_cache_and_the_share_read_from_it() -> None:
    done = Event("turn_done", {"made": []}, _at(60))
    agent = {"input": 4, "output": 1, "cache": {"read": 1_000, "write": 50}}
    usage = [
        Usage(ERGO, "lesson_agent", agent),
        Usage(ERGO, "lesson_agent", agent, cache_missed=True),
    ]

    run = measured("slides", 1, "baseline", "RVT-1", _events(done), usage)

    assert run.by_role["lesson_agent"].cache_misses == 1
    assert run.by_role["lesson_agent"].cache_share() == pytest.approx(2_000 / 2_108)
