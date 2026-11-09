"""Record the runs that the defence demo plays back, on one rehearsal lesson.

Replay plays back an earlier run of the engine, so one real run has to exist first. This makes it
on a lesson that has no plan yet: it reuses the study's plan, approves it, has the engine write
the class test, the lesson note, the revision note and the slides, then gives three class
learners the study's marks so their notes are written too. It calls a model, and takes about
half an hour. Run it once per instance.

    uv run python scripts/record_demo_run.py --api https://... --teacher-code CODE \
        --researcher-code CODE --workspace-id UUID --lesson-period-id UUID

The demo lesson must have the same plan, so reuse the plan of this lesson there. Keep this lesson
and its materials: they are the recordings.
"""

from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

TIMEOUT_SECONDS = 120
POLL_SECONDS = 20
REVISION_NOTE_ATTEMPTS = 5
STUDY_PLAN_VERSION = "LPV-STUDY-t2-w09"
PLAN_FILE = Path(__file__).resolve().parents[3] / "docs" / "demo" / "study-week9-plan.json"
BANDS = ("extend", "reinforce", "remediate")
LEARNER_PAIRS = 3


class Api:
    def __init__(self, base: str) -> None:
        self._base = base.rstrip("/")

    def call(self, method: str, path: str, code: str, body: object = None) -> object:
        request = urllib.request.Request(
            f"{self._base}{path}",
            method=method,
            data=json.dumps(body).encode() if body is not None else None,
            headers={"x-teacher-code": code, "content-type": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
                raw = response.read().decode()
        except urllib.error.HTTPError as error:
            raise SystemExit(
                f"{method} {path}: {error.code} {error.read().decode()[:300]}"
            ) from error
        return json.loads(raw) if raw else None


def obj(value: object) -> dict[str, object]:
    if not isinstance(value, dict):
        raise SystemExit(f"expected an object, got {str(value)[:120]}")
    return value


def items(value: object) -> list[dict[str, object]]:
    if not isinstance(value, list):
        raise SystemExit(f"expected a list, got {str(value)[:120]}")
    return [obj(item) for item in value]


def wait_for(api: Api, code: str, job_id: str, label: str) -> bool:
    """Wait for a job to end; true when it succeeded."""
    while True:
        job = obj(api.call("GET", f"/jobs/{job_id}", code))
        if job.get("finished_at"):
            print(f"{label}: {job['state']} {str(job.get('error') or '')[:160]}")
            return job["state"] == "succeeded"
        time.sleep(POLL_SECONDS)


def generate(
    api: Api, code: str, version: str, kind: str, writer: str | None, tries: int = 1
) -> None:
    body: dict[str, object] = {"plan_version_id": version, "type": kind, "level": "class"}
    if writer:
        body["pipeline"] = writer
    for attempt in range(1, tries + 1):
        job = obj(api.call("POST", "/content", code, body))
        if wait_for(api, code, str(job["job_id"]), f"{kind} attempt {attempt}"):
            return
    raise SystemExit(f"{kind} failed {tries} times")


def approve(api: Api, code: str, version: str, kind: str) -> None:
    found = items(api.call("GET", f"/content?plan_version_id={version}&type={kind}", code))
    pending = [
        item for item in found if item["review_status"] == "pending" and not item.get("student_id")
    ]
    for item in pending:
        api.call(
            "POST", f"/content/{item['id']}/approvals", code, {"expected_version": item["version"]}
        )
        print(f"{kind}: approved")


def reuse_plan(api: Api, code: str, lesson: str) -> str:
    plan = json.loads(PLAN_FILE.read_text())
    body: dict[str, object] = {"session_id": lesson, "session_plan": plan}
    reused = obj(api.call("POST", "/artefacts/lesson-plans/reuse", code, body))
    if reused["status"] == "needs_curriculum_choice":
        first = str(items(reused["choices"])[0]["curriculum_objective_id"])
        body["curriculum_choices"] = {
            str(o["lesson_objective_id"]): first for o in items(reused["unmapped"])
        }
        reused = obj(api.call("POST", "/artefacts/lesson-plans/reuse", code, body))
    version = str(obj(obj(reused["plan"]))["version_id"])
    approve(api, code, version, "lesson-plan")
    return version


def suggested_pairs(api: Api, code: str, workspace: str, lesson: str) -> list[dict[str, str]]:
    """The pairing the Class evidence panel suggests, so the demo lesson finds these notes."""
    learners = items(
        obj(api.call("GET", f"/teaching/workspaces/{workspace}/lessons/{lesson}/evidence", code))[
            "learners"
        ]
    )
    free = sorted(
        (learner for learner in learners if learner["last_test"] is None),
        key=lambda learner: str(learner["full_name"]),
    )[:LEARNER_PAIRS]
    study = items(
        obj(
            api.call(
                "GET", f"/teaching/workspaces/{workspace}/lessons/{lesson}/study-results", code
            )
        )["learners"]
    )
    by_band = [
        next(s for s in study if s["band"] == band)
        for band in BANDS
        if any(s["band"] == band for s in study)
    ]
    order = [*by_band, *(s for s in study if s not in by_band)]
    return [
        {"student_id": str(learner["student_id"]), "study_student_id": str(order[at]["student_id"])}
        for at, learner in enumerate(free)
        if at < len(order)
    ]


def set_learner_default(api: Api, code: str, generator: str) -> None:
    api.call(
        "PUT",
        "/content/types/revision-note/default-generator",
        code,
        {"level": "learner", "generator": generator},
    )


def learner_default(api: Api, code: str) -> str:
    kind = obj(api.call("GET", "/content/types/revision-note", code))
    return str(
        next(
            g["ref"]
            for g in items(kind["generators"])
            if g["level"] == "learner" and g["status"] == "default"
        )
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", default="http://localhost:8000")
    parser.add_argument("--teacher-code", required=True)
    parser.add_argument("--researcher-code", required=True)
    parser.add_argument("--workspace-id", required=True)
    parser.add_argument("--lesson-period-id", required=True)
    args = parser.parse_args()
    api, teacher = Api(args.api), args.teacher_code

    version = reuse_plan(api, teacher, args.lesson_period_id)
    generate(api, teacher, version, "class-test", "class-test-writer")
    approve(api, teacher, version, "class-test")
    generate(api, teacher, version, "lesson-note", "lesson-note-writer")
    approve(api, teacher, version, "lesson-note")
    generate(api, teacher, version, "revision-note", "revision-note-writer", REVISION_NOTE_ATTEMPTS)
    approve(api, teacher, version, "revision-note")
    generate(api, teacher, version, "slide-deck", None)

    path = f"/teaching/workspaces/{args.workspace_id}/lessons/{args.lesson_period_id}/study-results"
    api.call("POST", path, teacher, {"from_plan_version_id": STUDY_PLAN_VERSION})
    pairs = suggested_pairs(api, teacher, args.workspace_id, args.lesson_period_id)
    before = learner_default(api, args.researcher_code)
    set_learner_default(api, args.researcher_code, "revision-note-learner-writer")
    try:
        api.call("POST", f"{path}/stand-ins", teacher, {"pairs": pairs})
        while len(
            [
                i
                for i in items(
                    api.call(
                        "GET", f"/content?plan_version_id={version}&type=revision-note", teacher
                    )
                )
                if i.get("student_id")
            ]
        ) < len(pairs):
            time.sleep(POLL_SECONDS)
    finally:
        set_learner_default(api, args.researcher_code, before)
    print(f"Recorded on plan version {version}. Keep this lesson.")


if __name__ == "__main__":
    main()
