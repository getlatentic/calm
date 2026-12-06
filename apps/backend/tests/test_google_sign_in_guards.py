"""What keeps Google sign-in honest: who may stand in for Google, and where a visitor may land."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.domains.users.application.google_redirect import (
    DEFAULT_NEXT,
    from_cookie,
    new_attempt,
    safe_next,
    to_cookie,
)
from app.domains.users.infrastructure.google_oidc import GOOGLE_ISSUER, issuer_from

DEPLOY = Path(__file__).resolve().parents[3] / "deploy" / "ansible"


@pytest.mark.parametrize(
    ("environ", "issuer"),
    [
        ({}, GOOGLE_ISSUER),
        ({"GOOGLE_OIDC_ISSUER": " "}, GOOGLE_ISSUER),
        ({"GOOGLE_OIDC_ISSUER": "http://localhost:8080/default/"}, "http://localhost:8080/default"),
        ({"GOOGLE_OIDC_ISSUER": "http://127.0.0.1:8080/default"}, "http://127.0.0.1:8080/default"),
    ],
)
def test_google_or_a_test_provider_on_this_machine_is_trusted(environ: dict, issuer: str) -> None:
    assert issuer_from(environ) == issuer


@pytest.mark.parametrize(
    "issuer",
    [
        "https://evil.example",
        "https://localhost.evil.example",
        "http://localhost.evil.example:8080",
        "https://localhost:8080/default",
        "http://10.0.0.5:8080/default",
    ],
)
def test_no_other_provider_is_trusted_and_the_server_will_not_start(issuer: str) -> None:
    from app.server import create_app

    with pytest.raises(ValueError, match="GOOGLE_OIDC_ISSUER"):
        issuer_from({"GOOGLE_OIDC_ISSUER": issuer})
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("GOOGLE_OIDC_ISSUER", issuer)
        with pytest.raises(ValueError, match="GOOGLE_OIDC_ISSUER"):
            create_app()


def test_a_deployed_server_is_never_given_a_test_provider() -> None:
    deployed = [path for path in DEPLOY.rglob("*") if path.is_file() and ".vault" not in path.name]

    assert deployed, f"no deploy files under {DEPLOY}"
    assert not [
        p
        for p in deployed
        if "GOOGLE_OIDC_ISSUER" in p.read_text(encoding="utf-8", errors="ignore")
    ]


@pytest.mark.parametrize(
    ("asked", "lands"),
    [
        ("/invites/tok-1", "/invites/tok-1"),
        ("/app?tab=plans", "/app?tab=plans"),
        (None, DEFAULT_NEXT),
        ("", DEFAULT_NEXT),
        ("https://evil.example", DEFAULT_NEXT),
        ("//evil.example", DEFAULT_NEXT),
        ("/\\evil.example", DEFAULT_NEXT),
        ("/ok\r\nSet-Cookie: x", DEFAULT_NEXT),
        ("/" + "a" * 600, DEFAULT_NEXT),
    ],
)
def test_after_sign_in_the_visitor_lands_only_on_a_page_of_the_frontend(
    asked: str | None, lands: str
) -> None:
    assert safe_next(asked) == lands


def test_the_attempt_survives_the_cookie_and_anything_else_is_not_an_attempt() -> None:
    attempt = new_attempt("http://localhost:3000", "/app")

    assert from_cookie(to_cookie(attempt)) == attempt
    assert len({attempt.state, attempt.nonce, attempt.verifier}) == 3
    for junk in (None, "", "not base64 !", "e30=", "x" * 5000, to_cookie(attempt)[:-4]):
        assert from_cookie(junk) is None
