"""A plugin read from a folder: the type it adds, its spec, its skills and its servers."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

from app.domains.artefacts.core.domain.mcp_refs import McpServerRef
from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.content.domain.skills import Skill
from app.domains.content.domain.types import ContentTypeDefinition
from app.domains.content.plugins.manifest import PluginManifest


@dataclass(frozen=True)
class Plugin:
    manifest: PluginManifest
    definition: ContentTypeDefinition
    #: The spec as written, its skills pinned at revision 1 until they are installed.
    spec: ContentSpecification
    skills: tuple[Skill, ...]
    servers: tuple[McpServerRef, ...]
    #: Every file of the folder by its path, as text, so a run can copy them.
    files: Mapping[str, str]
