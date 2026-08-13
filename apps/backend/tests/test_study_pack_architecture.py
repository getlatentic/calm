"""Executable boundaries for the conditioned study-pack generation flow."""

from __future__ import annotations

import ast
import inspect
from pathlib import Path

import dspy

from app.domains.experiments.application.store import ExperimentStore, ExperimentStoreFactory
from app.domains.experiments.study_pack.condition_runs.artefacts_port import (
    ConditionRunArtefacts,
)
from app.domains.experiments.study_pack.condition_runs.store import ConditionRuns
from app.domains.experiments.study_pack.generation.compose_section import ComposeSection
from app.domains.experiments.study_pack.generation.critique_sections import CritiqueSections
from app.domains.experiments.study_pack.generation.edit_section import EditSection
from app.domains.experiments.study_pack.generation.generate_section import GenerateSection
from app.domains.experiments.study_pack.generation.generate_section_from_sources import (
    GenerateSectionFromSources,
)
from app.domains.experiments.study_pack.generation.personalise_section import PersonaliseSection
from app.domains.experiments.study_pack.generation.ports import SectionGenerator
from app.domains.experiments.study_pack.generation.repair_section import RepairGeneratedSection
from app.domains.experiments.study_pack.generation.revise_study_pack import ReviseStudyPack
from app.domains.experiments.study_pack.request.schemas import SectionGenerationUnit

BACKEND_ROOT = Path(__file__).parents[1]
STUDY_PACK_ROOT = BACKEND_ROOT / "app/domains/experiments/study_pack"


def test_each_section_generation_method_is_one_dspy_module() -> None:
    for operation in (GenerateSection, GenerateSectionFromSources, ComposeSection):
        assert issubclass(operation, dspy.Module)
        assert "aforward" in vars(operation)


def test_other_model_operations_use_domain_names() -> None:
    for operation in (
        RepairGeneratedSection,
        PersonaliseSection,
        CritiqueSections,
        EditSection,
        ReviseStudyPack,
    ):
        assert issubclass(operation, dspy.Module)
        assert not any(
            mechanism in operation.__name__
            for mechanism in ("Program", "Signature", "Service", "Command")
        )


def test_section_generator_port_owns_one_unit_not_pack_batching() -> None:
    operations = {
        name
        for name, value in vars(SectionGenerator).items()
        if not name.startswith("_") and inspect.isfunction(value)
    }
    assert operations == {"generate_section"}


def test_generation_unit_names_its_one_to_one_output_boundary() -> None:
    assert SectionGenerationUnit.__doc__
    assert "one generated section" in SectionGenerationUnit.__doc__.lower()


def test_study_pack_root_is_an_architectural_index() -> None:
    assert {path.name for path in STUDY_PACK_ROOT.glob("*.py")} == {"__init__.py"}


def test_hypothesis_hierarchy_replaces_filename_prefixes() -> None:
    for hypothesis in ("h1", "h2"):
        files = {path.name for path in (STUDY_PACK_ROOT / "workflow" / hypothesis).glob("*.py")}
        assert not any(name.startswith(f"{hypothesis}_") for name in files)


def test_production_code_does_not_import_research_harnesses() -> None:
    offenders: list[str] = []
    for path in (BACKEND_ROOT / "app").rglob("*.py"):
        for line_number, line in enumerate(path.read_text().splitlines(), start=1):
            stripped = line.strip()
            if stripped.startswith(("import experiments", "from experiments")):
                offenders.append(f"{path.relative_to(BACKEND_ROOT)}:{line_number}")
    assert offenders == []


# The persistence boundary is the one place a pattern word is the domain word: a
# store IS the unit of work, and naming it anything else hides which call writes.
# Everywhere else a mechanism suffix stands in for a missing domain verb.
_PERSISTENCE_BOUNDARY = ("condition_runs/store.py", "infrastructure")


def test_study_pack_public_classes_do_not_use_mechanism_suffixes() -> None:
    forbidden = ("Factory", "Recorder", "Resolver", "Writer", "Store", "Service", "Command")
    offenders: list[str] = []
    for path in STUDY_PACK_ROOT.rglob("*.py"):
        location = str(path.relative_to(STUDY_PACK_ROOT))
        if location.startswith(_PERSISTENCE_BOUNDARY):
            continue
        tree = ast.parse(path.read_text())
        for node in tree.body:
            if isinstance(node, ast.ClassDef) and node.name.endswith(forbidden):
                offenders.append(f"{location}:{node.name}")
    assert offenders == []


def test_condition_runs_are_records_behind_one_unit_of_work() -> None:
    files = {path.name for path in (STUDY_PACK_ROOT / "condition_runs").glob("*.py")}
    # ``artefacts_port`` is the review pack a run materialises, stated as a port so
    # the builder can live in the artefacts domain (refactor-backlog §3.1).
    assert files == {"__init__.py", "artefacts_port.py", "records.py", "store.py"}

    assert _operations(ConditionRuns) == {"record"}
    assert _operations(ConditionRunArtefacts) == {"stage"}
    # experiments + condition_runs are properties, so only the lifetime verbs are operations.
    assert _operations(ExperimentStore) == {"commit", "rollback"}
    assert _operations(ExperimentStoreFactory) == set()  # it is called, not addressed


def _operations(port: type) -> set[str]:
    return {
        name
        for name, value in vars(port).items()
        if not name.startswith("_") and inspect.isfunction(value)
    }
