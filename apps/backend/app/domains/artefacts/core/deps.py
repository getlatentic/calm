from app.domains.artefacts.core.application.build_jobs import ArtefactLifecycleManager
from app.domains.artefacts.core.application.job_runner import ArtefactJobRunner
from app.domains.artefacts.core.application.service import ArtefactApplicationService


def get_artefact_job_runner() -> ArtefactJobRunner:
    return ArtefactJobRunner()


def get_artefact_lifecycle_manager(
    runner: ArtefactJobRunner | None = None,
) -> ArtefactLifecycleManager:
    artefact_service = ArtefactApplicationService()
    return ArtefactLifecycleManager(
        artefact_service=artefact_service,
        runner=runner or ArtefactJobRunner(artefact_service),
    )
