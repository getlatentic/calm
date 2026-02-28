from app.domains.compiler.services.compiler_service import CompilerService
from app.domains.compiler.services.job_runner import CompilerJobRunner


def get_compiler_service() -> CompilerService:
    return CompilerService()


def get_compiler_job_runner() -> CompilerJobRunner:
    return CompilerJobRunner()
