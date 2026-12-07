"""CORS origin matching.

Which browser origins may call the API is configured entirely from one env var,
``CORS_ALLOWED_ORIGINS`` — nothing project-specific is baked into this code. The
value is a list of origin *patterns* separated by commas or whitespace (neither
can appear in an origin, so they never clash with the values). Each pattern is
either an exact origin or uses ``*`` as a wildcard:

    https://app.example.com          one exact origin
    https://*.example.com            every subdomain (e.g. Cloudflare Pages previews)
    http://localhost:*               any localhost port
    *.example.com                    scheme-less -> matches http and https

``*`` expands to ``[^/]+`` (one or more non-slash characters: a port, a label,
or several dotted labels) and never crosses a ``/``, so a wildcard can't reach
into a path. A pattern without a scheme matches both http and https.

Patterns compile to a single regex handed to Starlette's ``CORSMiddleware``,
which matches the Origin header with ``re.fullmatch`` — so the anchored trailing
segment defeats suffix attacks (``https://*.example.com`` never matches
``https://x.example.com.evil.com``). With nothing configured, localhost on any port
is allowed, so local development needs no configuration. A deployed API names its
origins, and then localhost is not one: Google sign-in returns to an allowed origin,
and a page on someone's localhost must not receive their sign-in.
"""

from __future__ import annotations

import re

_LOCAL_DEV_ORIGINS: tuple[str, ...] = (r"http://localhost:\d+", r"http://127\.0\.0\.1:\d+")

# An origin can't contain a comma or whitespace, so either safely separates
# patterns in the env value.
_SEPARATOR = re.compile(r"[,\s]+")


def parse_origin_patterns(raw: str) -> list[str]:
    """Split a comma/whitespace-separated env value into trimmed patterns."""
    return [pattern for pattern in _SEPARATOR.split(raw.strip()) if pattern]


def origin_pattern_to_regex(pattern: str) -> str:
    """Translate one origin pattern into a regex.

    Everything is escaped literally except ``*``, which becomes ``[^/]+``. A
    pattern without an explicit ``scheme://`` is treated as a host[:port] and
    matched against both http and https.
    """
    pattern = pattern.strip()
    body = re.escape(pattern).replace(r"\*", r"[^/]+")
    return body if "://" in pattern else rf"https?://{body}"


def build_cors_origin_regex(raw_origins: str) -> str:
    """Build the ``allow_origin_regex`` from the configured patterns.

    One alternative per configured pattern, or the localhost origins when none is
    configured. Each alternative is parenthesised so the ``|`` is unambiguous under
    ``re.fullmatch`` (how Starlette tests origins).
    """
    configured = [
        origin_pattern_to_regex(pattern) for pattern in parse_origin_patterns(raw_origins)
    ]
    alternatives = configured or list(_LOCAL_DEV_ORIGINS)
    return "|".join(f"({alternative})" for alternative in alternatives)


def allowed_origin(origin: str | None, raw_origins: str) -> str | None:
    """``origin`` when it is one the API answers, else None: a link may be built on it."""
    if not origin:
        return None
    return origin if re.fullmatch(build_cors_origin_regex(raw_origins), origin) else None
