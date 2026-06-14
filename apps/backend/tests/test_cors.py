"""CORS origin-regex behaviour.

Starlette's CORSMiddleware tests an Origin header against ``allow_origin_regex``
with ``re.fullmatch``, so these tests apply the regex the same way to prove the
deploy pattern allows Cloudflare Pages preview/branch deploys while rejecting
look-alike origins.
"""

from __future__ import annotations

import re

from app.cors import LOCALHOST_ORIGIN_REGEX, build_cors_origin_regex

# The pattern host_vars/greencloud.yml feeds in via CORS_ALLOWED_ORIGIN_REGEX.
LPCG_PAGES_REGEX = r"https://([a-z0-9-]+\.)?lpcg\.pages\.dev"


def _allows(regex: str, origin: str) -> bool:
    """Mirror Starlette: an origin is allowed iff the regex fullmatches it."""
    return re.compile(regex).fullmatch(origin) is not None


def test_empty_extra_regex_is_localhost_only() -> None:
    assert build_cors_origin_regex("") == LOCALHOST_ORIGIN_REGEX
    assert build_cors_origin_regex("   ") == LOCALHOST_ORIGIN_REGEX


def test_extra_regex_is_ored_with_localhost() -> None:
    combined = build_cors_origin_regex(LPCG_PAGES_REGEX)
    assert combined == f"({LOCALHOST_ORIGIN_REGEX})|({LPCG_PAGES_REGEX})"
    # Localhost (any port) stays allowed once an extra regex is configured.
    assert _allows(combined, "http://localhost:5173")
    assert _allows(combined, "http://localhost:3000")


def test_pages_previews_are_allowed() -> None:
    combined = build_cors_origin_regex(LPCG_PAGES_REGEX)
    assert _allows(combined, "https://lpcg.pages.dev")  # production apex
    assert _allows(combined, "https://a1b2c3d4.lpcg.pages.dev")  # commit preview
    assert _allows(combined, "https://feat-mobile-responsive.lpcg.pages.dev")  # branch alias


def test_look_alike_origins_are_rejected() -> None:
    combined = build_cors_origin_regex(LPCG_PAGES_REGEX)
    # Suffix attack — our host is only a prefix of the real origin host.
    assert not _allows(combined, "https://lpcg.pages.dev.evil.com")
    # A different project that merely contains "lpcg" in its single label.
    assert not _allows(combined, "https://evil-lpcg.pages.dev")
    # Right host, wrong scheme.
    assert not _allows(combined, "http://lpcg.pages.dev")
    # Unrelated origin.
    assert not _allows(combined, "https://attacker.example.com")
