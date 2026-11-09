"""Have the three demo students answer a lesson's class test, so their notes can be made.

Student One answers every question right, Student Two every other one right, and Student Three
none. The teacher must have sent the class test. Usage:

    uv run python scripts/demo_students_answer.py LPV-... --teacher-code CODE \
        --student ST-1=CODE-1 --student ST-2=CODE-2 --student ST-3=CODE-3

The student ids are the learners' public ids (`ST-...`, shown by the class's learners list); each
code is that student's sign-in code.
"""

from __future__ import annotations

import argparse
import json
import urllib.error
import urllib.request
from collections.abc import Callable

TIMEOUT_SECONDS = 60

#: How each student picks an answer: the right option (0) or a wrong one (1), by question number.
PICKS: tuple[Callable[[int], int], ...] = (lambda n: 0, lambda n: n % 2, lambda n: 1)


def call(api: str, path: str, code: str, body: dict[str, object] | None = None) -> object:
    request = urllib.request.Request(
        f"{api}{path}",
        data=json.dumps(body).encode() if body is not None else None,
        headers={"x-teacher-code": code, "content-type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"{path}: {error.code} {error.read().decode()[:300]}") from error


def answer_key(api: str, teacher_code: str, plan_version_id: str) -> dict[str, tuple[str, str]]:
    """For each item of the lesson's class test, its right option and one wrong one."""
    content = call(api, f"/content?plan_version_id={plan_version_id}&type=class-test", teacher_code)
    sent = (
        [item for item in content if isinstance(item, dict) and item["review_status"] == "approved"]
        if isinstance(content, list)
        else []
    )
    if not sent:
        raise SystemExit("the class test has not been approved and sent")
    test = call(api, f"/content/{sent[0]['id']}", teacher_code)
    if not isinstance(test, dict):
        raise SystemExit("the class test could not be read")
    items = test["content"]["items"]
    return {
        item["item_id"]: (
            item["correct_option"],
            next(option for option in item["options"] if option != item["correct_option"]),
        )
        for item in items
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan_version_id")
    parser.add_argument("--api", default="http://localhost:8000")
    parser.add_argument("--teacher-code", required=True)
    parser.add_argument("--student", action="append", required=True, metavar="ID=CODE")
    args = parser.parse_args()
    if len(args.student) != len(PICKS):
        raise SystemExit(f"give {len(PICKS)} students, one --student ID=CODE each")
    key = answer_key(args.api, args.teacher_code, args.plan_version_id)
    for pair, pick in zip(args.student, PICKS, strict=True):
        student_id, code = pair.split("=", 1)
        answers = [
            {"item_id": item, "selected_option": options[pick(number)]}
            for number, (item, options) in enumerate(key.items())
        ]
        call(
            args.api,
            "/assessments/exit-assessment",
            code,
            {"student_id": student_id, "plan_version_id": args.plan_version_id, "answers": answers},
        )
        print(f"{student_id} answered {len(answers)} questions")


if __name__ == "__main__":
    main()
