"""WeasyPrint renderer for a post-class review pack (C0–C4 / P0–P1) → PDF.

A condition/personalisation pack's manifest is the same steps + content-blocks
shape as a lesson plan, so this reuses this package's shared primitives
(markdown→HTML with math, per-block rendering, the Jinja env, the font-bound
stylesheet, the macOS native-lib shim) — no duplication. Researcher-facing
export of a generated pack, matching the lesson-plan + rater-pack PDFs.

Public entry point: :func:`render_pack_pdf`.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any, cast

from app.config import CONFIG
from app.domains.evaluation.application.worksheet_html.renderer import (
    _PACKAGE_DIR,
    _block,
    _ensure_native_lib_path,
    _jinja_environment,
    _sequence,
    _stylesheet,
    _text_or_dash,
    _text_or_none,
)

_TEMPLATE_NAME = "pack.html.j2"


def render_pack_pdf(manifest: Mapping[str, object], *, pack_label: str) -> bytes:
    """Render a review-pack manifest to PDF bytes via WeasyPrint."""
    _ensure_native_lib_path()
    from weasyprint import HTML  # lazy import so the native-lib path is set first

    html = render_pack_html(manifest, pack_label=pack_label)
    return cast(bytes, HTML(string=html, base_url=str(_PACKAGE_DIR)).write_pdf())


def render_pack_html(manifest: Mapping[str, object], *, pack_label: str) -> str:
    """Render the pack HTML only (no PDF) — useful for tests/debugging."""
    context: dict[str, Any] = {
        "stylesheet": _stylesheet() + _PACK_CSS,
        "institution_name": CONFIG.institution_name.upper(),
        "study_title": CONFIG.study_title,
        "pack_label": pack_label,
        "title": _text_or_none(manifest.get("title")) or _text_or_dash(manifest.get("subtopic")),
        "steps": [
            _step(cast(Mapping[str, object], step))
            for step in _sequence(manifest.get("steps"))
            if isinstance(step, Mapping)
        ],
    }
    template = _jinja_environment().get_template(_TEMPLATE_NAME)
    return cast(str, template.render(**context))


def _step(step: Mapping[str, object]) -> dict[str, Any]:
    title = _text_or_none(step.get("title")) or _text_or_none(step.get("step_id")) or "Section"
    return {
        "title": title,
        "blocks": [
            rendered
            for block in _sequence(step.get("blocks"))
            if isinstance(block, Mapping)
            for rendered in (_block(cast(Mapping[str, object], block)),)
            if rendered is not None
        ],
    }


_PACK_CSS = """
.pack-cover { margin-bottom: 1.2rem; }
.pack-institution { font-size: 8pt; letter-spacing: 0.18em; color: #6b6b6b; margin: 0; }
.pack-study-title { font-size: 9pt; color: #8a8a8a; margin: 0.1rem 0 0; }
.pack-eyebrow { font-size: 8pt; letter-spacing: 0.16em; color: #9a5a3a; margin: 0.9rem 0 0.2rem; }
.pack-title { font-size: 17pt; font-weight: 700; margin: 0 0 0.2rem; }
.pack-label { font-size: 8pt; color: #9a9a9a; font-family: monospace; }
.pack-step { border: 1px solid #e3e0da; border-radius: 4px; padding: 0.7rem 0.9rem;
  margin: 0.6rem 0; break-inside: avoid; }
.pack-step-title { font-size: 11pt; font-weight: 700; margin: 0 0 0.3rem; }
.pack-block { margin-top: 0.5rem; padding-left: 0.6rem; border-left: 2px solid #eee; }
.pack-block .lab { font-size: 8pt; letter-spacing: 0.08em; color: #9a5a3a; }
"""
