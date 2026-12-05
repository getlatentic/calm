import {
  sourceLabel,
  statusWord,
  type NumberedVersion,
} from "./planVersions";

export type HistoryRow = {
  version: NumberedVersion;
  title: string;
  facts: string;
  /** Every version but the first can be compared with the one before it. */
  canCompare: boolean;
  buttonLabel: string;
  /** The version number to show changes for after the button is pressed, or null to hide them. */
  nextShown: number | null;
};

/** The history list, newest version first. */
export function historyRowsOf(
  versions: readonly NumberedVersion[],
  currentVersionId: string,
  shown: number | null,
): HistoryRow[] {
  return [...versions].reverse().map((version) => {
    const isShown = shown === version.number;
    const currentNote = version.version_id === currentVersionId ? " · current" : "";
    return {
      version,
      title: `Version ${version.number}${currentNote}`,
      facts: [
        sourceLabel(version.source_type),
        statusWord(version.status),
        version.created_at.slice(0, 10),
      ]
        .filter(Boolean)
        .join(" · "),
      canCompare: version.number > 1,
      buttonLabel: isShown ? "Hide changes" : "What changed",
      nextShown: isShown ? null : version.number,
    };
  });
}

/** The version whose changes are open, and the version before it; null while none is open. */
export function openedChange(
  versions: readonly NumberedVersion[],
  shown: number | null,
): { open: NumberedVersion; before: NumberedVersion } | null {
  const open = versions.find((version) => version.number === shown);
  if (!open) return null;
  const before = versions[open.number - 2];
  return before ? { open, before } : null;
}
