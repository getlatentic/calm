"""The datasets fetched from the Hub: kept in a mirror, copied out only when every file checks."""

from __future__ import annotations

import fnmatch
import hashlib
import json
from collections.abc import Callable
from pathlib import Path

from scripts.seeds.fetch_datasets import main

REPO = "owner/ng-jss1-math-curriculum"
REVISION = "0" * 40
PLACES = {"curriculum": "dataset/processed/curriculum"}
MIRROR = "dataset/hub/ng-jss1-math-curriculum"


def _provenance(files: dict[str, bytes]) -> bytes:
    entries = [{"path": p, "sha256": hashlib.sha256(b).hexdigest()} for p, b in files.items()]
    return json.dumps({"files": entries}).encode()


def _entry(
    files: dict[str, bytes],
    places: dict[str, str] = PLACES,
    include: list[str] | None = None,
    **extra: object,
) -> dict[str, object]:
    entry: dict[str, object] = {
        "repo": REPO,
        "revision": REVISION,
        "provenance_sha256": hashlib.sha256(_provenance(files)).hexdigest(),
        "places": places,
        **extra,
    }
    if include:
        entry["include"] = include
    return entry


def _lock(root: Path, *entries: dict[str, object]) -> None:
    lock = root / "dataset" / "datasets.lock.json"
    lock.parent.mkdir(parents=True, exist_ok=True)
    lock.write_text(json.dumps({"datasets": list(entries)}), encoding="utf-8")


def _hub(
    files: dict[str, bytes],
    recorded: dict[str, bytes] | None = None,
    asked: list[list[str]] | None = None,
) -> Callable[..., str]:
    """A stand-in for ``snapshot_download`` serving one dataset, as the Hub lays it out on disk."""
    provenance = _provenance(files if recorded is None else recorded)

    def snapshot(
        *,
        repo_id: str,
        repo_type: str,
        revision: str,
        local_dir: str,
        allow_patterns: list[str] | None = None,
    ) -> str:
        assert (repo_id, repo_type, revision) == (REPO, "dataset", REVISION)
        if asked is not None:
            asked.append(list(allow_patterns or []))
        served = {
            **files,
            "README.md": b"card",
            ".cache/huggingface/x": b"hub",
            "PROVENANCE.json": provenance,
        }
        for path, body in served.items():
            if allow_patterns and not any(fnmatch.fnmatchcase(path, p) for p in allow_patterns):
                continue
            (Path(local_dir) / path).parent.mkdir(parents=True, exist_ok=True)
            (Path(local_dir) / path).write_bytes(body)
        return local_dir

    return snapshot


def _fetch(root: Path, hub: Callable[..., str], *flags: str) -> int:
    return main(["--root", str(root), *flags], snapshot=hub)


def test_every_file_is_kept_in_the_mirror_and_copied_where_the_lock_places_its_folder(tmp_path):
    files = {"curriculum/jss1_topics.json": b"[1]", "curriculum/topics/01.json": b"{}"}
    _lock(tmp_path, _entry(files))
    assert _fetch(tmp_path, _hub(files)) == 0
    placed = tmp_path / "dataset/processed/curriculum"
    assert (placed / "jss1_topics.json").read_bytes() == b"[1]"
    assert (placed / "topics/01.json").read_bytes() == b"{}"
    assert (tmp_path / MIRROR / "curriculum/topics/01.json").read_bytes() == b"{}"
    assert not (placed / "README.md").exists()


def test_a_file_the_lock_gives_no_place_stays_in_the_mirror(tmp_path):
    files = {"curriculum/a.json": b"[1]", "transcripts/t2-w09/teacher.md": b"plan"}
    _lock(tmp_path, _entry(files))
    assert _fetch(tmp_path, _hub(files)) == 0
    assert (tmp_path / MIRROR / "transcripts/t2-w09/teacher.md").read_bytes() == b"plan"
    assert not (tmp_path / "dataset/processed/transcripts").exists()


def test_a_file_unlike_its_recorded_digest_refuses_the_fetch_and_copies_nothing(tmp_path):
    recorded = {"curriculum/jss1_topics.json": b"[2]"}
    _lock(tmp_path, _entry(recorded))
    assert _fetch(tmp_path, _hub({"curriculum/jss1_topics.json": b"[1]"}, recorded)) == 1
    assert not (tmp_path / "dataset/processed").exists()


def test_a_provenance_that_is_not_the_pinned_one_refuses_the_fetch(tmp_path):
    _lock(tmp_path, _entry({"curriculum/a.json": b"[1]"}))
    assert _fetch(tmp_path, _hub({"curriculum/a.json": b"[2]"})) == 1
    assert not (tmp_path / "dataset/processed").exists()


def test_a_second_fetch_downloads_nothing(tmp_path):
    files = {"curriculum/a.json": b"[1]", "curriculum/b.json": b"[2]"}
    _lock(tmp_path, _entry(files))
    assert _fetch(tmp_path, _hub(files)) == 0
    asked: list[list[str]] = []
    assert _fetch(tmp_path, _hub(files, asked=asked)) == 0
    assert asked == []


def test_a_file_removed_from_its_place_is_copied_back_from_the_mirror(tmp_path):
    files = {"curriculum/a.json": b"[1]"}
    _lock(tmp_path, _entry(files))
    assert _fetch(tmp_path, _hub(files)) == 0
    placed = tmp_path / "dataset/processed/curriculum/a.json"
    placed.unlink()
    asked: list[list[str]] = []
    assert _fetch(tmp_path, _hub(files, asked=asked)) == 0
    assert (placed.read_bytes(), asked) == (b"[1]", [])


def test_only_the_files_the_mirror_lacks_are_downloaded(tmp_path):
    files = {"curriculum/a.json": b"[1]", "curriculum/b.json": b"[2]"}
    _lock(tmp_path, _entry(files))
    assert _fetch(tmp_path, _hub(files)) == 0
    (tmp_path / MIRROR / "curriculum/b.json").write_bytes(b"damaged")
    asked: list[list[str]] = []
    assert _fetch(tmp_path, _hub(files, asked=asked)) == 0
    assert asked == [["curriculum/b.json"]]
    assert (tmp_path / "dataset/processed/curriculum/b.json").read_bytes() == b"[2]"


def test_a_file_in_place_with_other_bytes_is_replaced(tmp_path):
    files = {"curriculum/a.json": b"[1]"}
    _lock(tmp_path, _entry(files))
    placed = tmp_path / "dataset/processed/curriculum/a.json"
    placed.parent.mkdir(parents=True)
    placed.write_bytes(b"old")
    assert _fetch(tmp_path, _hub(files)) == 0
    assert placed.read_bytes() == b"[1]"


def test_a_file_in_place_that_the_dataset_does_not_have_is_reported_and_kept(tmp_path):
    files = {"curriculum/a.json": b"[1]"}
    _lock(tmp_path, _entry(files))
    old = tmp_path / "dataset/processed/curriculum/retired.json"
    old.parent.mkdir(parents=True)
    old.write_bytes(b"kept")
    assert _fetch(tmp_path, _hub(files)) == 1
    assert old.read_bytes() == b"kept"
    assert (tmp_path / "dataset/processed/curriculum/a.json").read_bytes() == b"[1]"


def test_a_stray_file_is_reported_even_when_its_path_matches_another_folder_s_file(tmp_path):
    files = {"curriculum/a.json": b"[1]", "scheme-of-work/jss1_scheme.json": b"{}"}
    _lock(tmp_path, _entry(files, {**PLACES, "scheme-of-work": "dataset/processed/scheme-of-work"}))
    stray = tmp_path / "dataset/processed/curriculum/scheme-of-work/jss1_scheme.json"
    stray.parent.mkdir(parents=True)
    stray.write_bytes(b"stray")
    assert _fetch(tmp_path, _hub(files)) == 1
    assert stray.read_bytes() == b"stray"


def test_a_lock_can_place_a_folder_inside_the_dataset_and_take_only_some_of_its_files(tmp_path):
    files = {
        "ratings/delivered/R1/a.docx": b"doc",
        "ratings/delivered/README.md": b"theirs",
        "ratings/ratings.csv": b"x",
        "runs/h1/run.json": b"{}",
    }
    places = {"ratings/delivered": "human_rating/delivered"}
    _lock(tmp_path, _entry(files, places, ["ratings/delivered/*.docx"]))
    kept = tmp_path / "human_rating/delivered/README.md"
    kept.parent.mkdir(parents=True)
    kept.write_bytes(b"ours")
    assert _fetch(tmp_path, _hub(files)) == 0
    assert (tmp_path / "human_rating/delivered/R1/a.docx").read_bytes() == b"doc"
    assert kept.read_bytes() == b"ours"
    assert not (tmp_path / MIRROR / "runs/h1/run.json").exists()


def test_experiment_datasets_are_fetched_only_when_asked_for(tmp_path):
    files = {"lessons/t2-w09.xml": b"<lesson/>"}
    _lock(tmp_path, _entry(files, {"lessons": "experiments/lessons"}, experiments=True))
    asked: list[list[str]] = []
    assert _fetch(tmp_path, _hub(files, asked=asked)) == 0
    assert asked == [] and not (tmp_path / "experiments").exists()
    assert _fetch(tmp_path, _hub(files), "--experiments") == 0
    assert (tmp_path / "experiments/lessons/t2-w09.xml").read_bytes() == b"<lesson/>"
