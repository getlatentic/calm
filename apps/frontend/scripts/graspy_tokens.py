"""Rewrite shadcn's colour classes in copied components to the graspy tokens.

shadcn names colours by role (primary, muted, ...); graspy names them in src/styles/globals.css,
and two names clash (muted is a text colour here, accent is the brand blue). It also points the
`cn` import at our own helper, as the CLI imports it from its `cn` package. Run it on a file
`npx shadcn@latest add` just wrote, then `npm uninstall cn --workspace @app/frontend`:

    python3 scripts/graspy_tokens.py src/shared/components/ui/<name>.tsx
"""

import re
import sys
from pathlib import Path


TOKENS = {
    "primary-foreground": "white", "secondary-foreground": "ink", "muted-foreground": "ink-2",
    "accent-foreground": "ink", "destructive-foreground": "white", "popover-foreground": "ink",
    "card-foreground": "ink", "primary": "accent", "secondary": "sunken", "muted": "sunken",
    "accent": "sunken", "destructive": "danger", "popover": "surface", "card": "surface",
    "background": "surface", "foreground": "ink", "border": "line", "input": "line-2",
    "ring": "accent",
}
UTIL = r"(bg|text|border|ring|outline|fill|stroke|placeholder|divide|caret|decoration|from|to)"
pattern = re.compile(UTIL + r"-(" + "|".join(sorted(TOKENS, key=len, reverse=True)) + r")(?=[/\s\"'\]):]|$)")

def rewrite(text: str) -> str:
    text = text.replace('from "cn"', 'from "@/shared/lib/utils"')
    text = re.sub(r'^"use client"\n', "", text, flags=re.M)
    # The app has no dark theme: drop every dark: class.
    text = re.sub(r"\s?dark:[^\s\"'`]+", "", text)
    return pattern.sub(lambda m: f"{m.group(1)}-{TOKENS[m.group(2)]}", text)

# A second run would read graspy's accent (the brand blue) as shadcn's accent (a hover grey).
ALREADY_GRASPY = re.compile(r"\b(text-ink|bg-sunken|border-line)\b")

for name in sys.argv[1:]:
    path = Path(name)
    text = path.read_text(encoding="utf-8")
    if ALREADY_GRASPY.search(text):
        sys.exit(f"{name} already uses the graspy tokens; run this once, on a file shadcn just wrote")
    path.write_text(rewrite(text), encoding="utf-8")
