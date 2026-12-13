"""Global application config (non-secret tunables).

Secrets stay in the environment (API keys, DB credentials — the LLM keys are
named in calm_dspy/models/records.py, DB creds via app/db/config.py). Everything else —
model name, generation modes, loop bounds, paths — lives here in code so the
environment stays small and config is discoverable in one place.

Import the singleton `CONFIG`; do not read these values from `os.getenv`.

These settings are intentionally code-only: they do **not** read from the
environment or a ``.env`` file (see ``_NoEnvSettings`` below). This preserves
the historical behaviour of the frozen-dataclass tree this module replaced —
the only env-sourced config lives in ``app/db/config.py``.
"""

from __future__ import annotations

from pathlib import Path

from calm.lesson_plan.settings import LessonPlanSettings
from pydantic import BaseModel, ConfigDict, Field
from pydantic_settings import (
    BaseSettings,
    PydanticBaseSettingsSource,
    SettingsConfigDict,
)


class _NoEnvSettings(BaseSettings):
    """A ``BaseSettings`` base that reads only code defaults — never the env.

    The non-secret application tunables are deliberately *not* environment
    driven. Overriding the settings sources to the empty tuple guarantees no
    field is ever populated from ``os.environ`` or a ``.env`` file, keeping the
    exact behaviour of the frozen dataclasses this replaced.
    """

    model_config = SettingsConfigDict(frozen=True)

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        # Only honour values passed at construction; ignore env, .env, secrets.
        return (init_settings,)


#: ``apps/backend``: the backend's local, untracked working data lives under it.
BACKEND_DIR = Path(__file__).resolve().parents[2]

#: The textbook's images, fetched with the textbook (dataset/README.md). The API serves them at
#: /textbook-images/, and the frontend and the audit PDF point each textbook image URL there.
TEXTBOOK_IMAGES_DIR = BACKEND_DIR / "dataset/processed/textbook/images"


class LessonPlanConfig(BaseModel):
    """Lesson-plan generation: the core's settings, with this backend's working folders."""

    model_config = ConfigDict(frozen=True)

    generation: LessonPlanSettings = Field(
        default_factory=lambda: LessonPlanSettings(
            diagnostics_dir=BACKEND_DIR / ".diagnostics" / "lesson-plans",
            # packages/calm-dspy/README.md, "The lesson-plan planning cache"
            infrastructure_cache_dir=BACKEND_DIR / ".cache" / "lesson-plan-infrastructure",
        )
    )
    dspy_status_logging: bool = True
    rlm_verbose: bool = True


class ResearchDefaultsConfig(BaseModel):
    """Default lesson context for the synthetic experiment harness.

    The teacher-in-the-loop synthetic flow starts by selecting the lesson context
    (school · term · subject · class · subtopic). These values are the canonical
    default a researcher seeds with — deliberately a *third-term* subtopic, so the
    demo exercises a post-foundational topic. Change the default subtopic here.
    """

    model_config = ConfigDict(frozen=True)

    grade: str = "JSS1"
    subject: str = "Mathematics"
    term: str = "Third Term"
    subtopic: str = "Area of regular plane shapes such as: squares, rectangles, parallelogram, etc."


class JobsConfig(BaseModel):
    """How the API process runs the background jobs queued in the ``jobs`` table."""

    model_config = ConfigDict(frozen=True)

    # Jobs run at once, each in a process of its own.
    slots: int = 4
    # How often the runner looks for work and at its running jobs.
    poll_seconds: float = 1.0
    # A running job's claim lasts this long unless renewed; a job whose claim lapses is
    # taken to have died and is run again.
    lease_seconds: int = 120
    # How often a running job renews its claim: well inside the lease.
    heartbeat_seconds: int = 30
    # A job's process that has not renewed its own claim after this is stopped and run again:
    # starting an interpreter and importing the app takes seconds, not minutes.
    start_limit_seconds: int = 10 * 60
    # A job still running after this is stopped and run again. A task makes at most
    # about 16 LLM calls, each capped at 300s, so the worst legitimate run is ~80 min.
    time_limit_seconds: int = 2 * 60 * 60


class SignInConfig(BaseModel):
    """Sign in with Google, through Google's OpenID Connect provider."""

    model_config = ConfigDict(frozen=True)

    google_issuer: str = "https://accounts.google.com"
    # The OAuth client "CALM" in the graspy Google Cloud project. Its id is public; its secret
    # is in GOOGLE_OAUTH_CLIENT_SECRET.
    google_client_id: str = (
        "110976513007-7ooe4buq7pn77unovg6vl70veq4qfo4q.apps.googleusercontent.com"
    )
    google_timeout_seconds: float = 10.0
    # The visitor has this long at Google before the sign-in must start again.
    attempt_minutes: int = 10
    # The code that carries a finished sign-in back to the frontend works once, this soon.
    handoff_seconds: int = 120
    # A sign-in lasts this long; the visitor signs in with Google again after it.
    session_days: int = 30


class LearnerSignInConfig(BaseModel):
    """A learner signs in with their student ID and a password of their own."""

    model_config = ConfigDict(frozen=True)

    # Wrong passwords in a row before the sign-in is locked, and how long it stays locked.
    max_failures: int = 5
    lock_minutes: int = 15
    min_password_length: int = 6
    # Wrong passwords from one address before it is refused for a while, whatever the student
    # IDs: this stops one client trying every ID. Up to this many addresses are remembered.
    address_max_failures: int = 20
    address_window_minutes: int = 15
    addresses_tracked: int = 10_000
    # scrypt's cost: 2**14 rounds of 8-block memory, about 16 MB and 50 ms a check.
    scrypt_n: int = 2**14
    scrypt_r: int = 8
    scrypt_p: int = 1


class GuestTeacherConfig(BaseModel):
    """The guest link: a teacher account anyone can open, to try the chat without signing up.

    Each guest's model work is paid for by the instance, so it is counted and capped.
    """

    model_config = ConfigDict(frozen=True)

    # A guest's session, kept in the browser that opened it, ends after this many days unused.
    idle_days: int = 5
    # How long a guest has, once they ask to sign in with Google, to finish signing in.
    claim_minutes: int = 10
    # New guests from one address in an hour; a workshop behind one address fits inside it.
    per_address_per_hour: int = 5
    # New guests from everyone in a day.
    per_day: int = 200
    # Chat messages and generations one guest may ask for in a day, and all guests together.
    asks_per_day: int = 20
    asks_per_day_total: int = 300


class TurnstileConfig(BaseModel):
    """Cloudflare Turnstile, which shows a person, not a script, opened a guest class.

    The widget's sitekey is public and lives in the frontend; its secret is in TURNSTILE_SECRET.
    """

    model_config = ConfigDict(frozen=True)

    siteverify_url: str = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
    timeout_seconds: float = 10.0


class InviteConfig(BaseModel):
    """Invitations into a workspace, and the email that carries each one."""

    model_config = ConfigDict(frozen=True)

    # An invitation that is not accepted by then has to be sent again.
    days: int = 14
    # A workspace may send this many invitations in a day: each is an email from CALM's sender.
    most_per_day: int = 20
    # Cloudflare Email Sending sends the invitation, from the subdomain onboarded to it. The
    # account and the sender are not secrets; the API token is, in CLOUDFLARE_EMAIL_API_TOKEN.
    cloudflare_account_id: str = "f868290b46a61872545e64f71de18d51"
    sender_address: str = "invites@notification.getlatentic.com"
    sender_name: str = "CALM"
    send_timeout_seconds: float = 10.0


class AppConfig(_NoEnvSettings):
    """Top-level non-secret application config."""

    # The model each role runs is declared in calm_dspy.models.records.ROLES, not here:
    # it is an experimental condition, and it must be one fact rather than a default
    # that call sites can reach around. Build LMs with dspy_lm.build_dspy_lm().
    # Display name of the single source textbook the corpus was ingested from.
    # Shown to expert raters as the source of grounded references (the internal
    # per-block ids like ``ch01-b029`` are collapsed away on the rater worksheet).
    # Set this to the real published title.
    textbook_name: str = "JSS1 Mathematics Textbook"
    lesson_plan: LessonPlanConfig = Field(default_factory=LessonPlanConfig)
    # Default lesson context the synthetic harness starts from (a 3rd-term subtopic).
    research_defaults: ResearchDefaultsConfig = Field(default_factory=ResearchDefaultsConfig)
    jobs: JobsConfig = Field(default_factory=JobsConfig)
    sign_in: SignInConfig = Field(default_factory=SignInConfig)
    invites: InviteConfig = Field(default_factory=InviteConfig)
    guest_teachers: GuestTeacherConfig = Field(default_factory=GuestTeacherConfig)
    turnstile: TurnstileConfig = Field(default_factory=TurnstileConfig)
    learner_sign_in: LearnerSignInConfig = Field(default_factory=LearnerSignInConfig)
    # Persist every LLM call, prompt and reply in full, to the generation_events table.
    # Off by default because the table grows with every call and nothing reads it
    # day to day; set true to capture calls for a research run.
    log_model_calls: bool = False


CONFIG = AppConfig()
