"""CORS origin-matching helpers.

The frontend SPA is served from a different origin than the API, so the
backend must explicitly allow it. Fixed origins are listed in
``CORS_ALLOWED_ORIGINS``; origins that cannot be enumerated ahead of time —
notably Cloudflare Pages preview/branch deploys at ``<hash>.<project>.pages.dev``
— are matched by an optional regex (``CORS_ALLOWED_ORIGIN_REGEX``). Localhost on
any port is always allowed so local dev never needs configuration.

Starlette's ``CORSMiddleware`` tests an Origin against the regex with
``re.fullmatch``, so each alternative is parenthesised to keep the ``|``
unambiguous against the whole string.
"""

from __future__ import annotations

# Any localhost port over http — vite/next dev servers, preview servers, tests.
LOCALHOST_ORIGIN_REGEX = r"http://localhost:\d+"


def build_cors_origin_regex(extra_origin_regex: str) -> str:
    """Combine the always-on localhost pattern with an optional deploy regex.

    Returns just the localhost pattern when ``extra_origin_regex`` is empty, so
    an unconfigured backend never accidentally widens its allowed origins.
    """
    extra = extra_origin_regex.strip()
    if not extra:
        return LOCALHOST_ORIGIN_REGEX
    return f"({LOCALHOST_ORIGIN_REGEX})|({extra})"
