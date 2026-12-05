"""The pages of the MCP Apps this server offers, each with the scripts it takes put in place.

A page marks where a script goes with an HTML comment, such as ``<!--bridge-->``, and the script
is a file beside it, so every page talks to its host through the one ``app_bridge.js``.
"""

from __future__ import annotations

from pathlib import Path

_HERE = Path(__file__).parent
#: The slot every page leaves for the script that talks to its host.
_BRIDGE = ("<!--bridge-->", "app_bridge.js")


def app_page(page: str, *scripts: tuple[str, str]) -> str:
    """The page named ``page``, with the host bridge and each ``(slot, script file)`` put in."""
    html = (_HERE / page).read_text(encoding="utf-8")
    for slot, script in (_BRIDGE, *scripts):
        if slot not in html:
            raise ValueError(f"{page} leaves no place for {script}")
        code = (_HERE / script).read_text(encoding="utf-8")
        html = html.replace(slot, f"<script>\n{code}</script>")
    return html
