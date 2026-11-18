"""The learning materials that ship with CALM, as plugins, with the server their checks run on."""

from __future__ import annotations

from pathlib import Path

#: The plugins a host installs: one folder each.
SHIPPED_DIR = Path(__file__).with_name("plugins")
#: Plugins a host keeps on hand and installs only when someone adds one.
LIBRARY_DIR = Path(__file__).with_name("library")
