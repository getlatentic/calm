"""Every research location is read when it is used, never when a module is imported.

A location read on import keeps the folder Python was in then: a caller that imports
``calm_study`` and changes folder afterwards would read and write the wrong ``research/``.
"""

from __future__ import annotations

import ast
from collections.abc import Iterator
from pathlib import Path

import pytest

import calm_study
from calm_study import paths

PACKAGE = Path(calm_study.__file__).parent


def _modules() -> dict[Path, ast.Module]:
    return {
        path: ast.parse(path.read_text(encoding="utf-8"))
        for path in PACKAGE.rglob("*.py")
        if "dsh-harness" not in path.parts
    }


def _calls(node: ast.AST, names: set[str]) -> list[ast.Call]:
    return [
        call
        for call in ast.walk(node)
        if isinstance(call, ast.Call) and isinstance(call.func, ast.Name) and call.func.id in names
    ]


def _locations(modules: dict[Path, ast.Module]) -> set[str]:
    """The functions in ``paths``, and every top-level function that returns a call to one."""
    names = {name for name in vars(paths) if callable(getattr(paths, name)) and name != "Path"}
    grew = True
    while grew:
        grew = False
        for tree in modules.values():
            for st in tree.body:
                if isinstance(st, ast.FunctionDef) and st.name not in names:
                    returns = [n for n in ast.walk(st) if isinstance(n, ast.Return) and n.value]
                    if any(_calls(r, names) for r in returns):
                        names.add(st.name)
                        grew = True
    return names


def _run_on_import(body: list[ast.stmt]) -> Iterator[ast.AST]:
    """What runs when a module is imported: everything but function bodies and ``__main__``."""
    for st in body:
        if isinstance(st, ast.FunctionDef | ast.AsyncFunctionDef):
            yield from st.decorator_list
            yield from st.args.defaults
            yield from (d for d in st.args.kw_defaults if d is not None)
        elif isinstance(st, ast.ClassDef):
            yield from st.decorator_list
            yield from _run_on_import(st.body)
        elif not (isinstance(st, ast.If) and "__name__" in ast.unparse(st.test)):
            yield st


def test_no_module_reads_a_research_location_on_import() -> None:
    modules = _modules()
    names = _locations(modules)

    read_on_import = [
        f"{path.relative_to(PACKAGE)}:{call.lineno} {ast.unparse(call)}"
        for path, tree in modules.items()
        for node in _run_on_import(tree.body)
        for call in _calls(node, names)
    ]

    assert {"h1_runs_dir", "eval_set_path"} <= names
    assert read_on_import == []


def test_a_location_follows_the_current_folder(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from calm_study.h1_condition_eval import dataset

    monkeypatch.chdir(tmp_path)

    assert dataset.eval_set_path() == tmp_path / "research/h1_condition_eval/eval_set.json"
