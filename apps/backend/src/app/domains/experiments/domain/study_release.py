"""Where the published MSc study lives on the Hugging Face Hub."""

HUB_OWNER = "tosinamuda"
#: The study the seed imports from the published datasets, when asked to.
STUDY_INVESTIGATION_ID = "INV-STUDY-2026-09"


def hub_repo(dataset: str) -> str:
    """The dataset's Hub repository id, e.g. ``tosinamuda/ng-jss1-math-lesson-plans``."""
    return f"{HUB_OWNER}/{dataset}"
