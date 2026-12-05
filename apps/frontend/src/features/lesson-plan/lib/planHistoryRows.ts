import {
  type NumberedVersion,
  sourceLabel,
  statusWord,
} from "./planVersions";

export type HistoryRow = {
  buttonLabel: string;
  /** Every version but the first can be compared with the one before it. */
  canCompare: boolean;
  facts: string;
  /** The version number to show changes for after the button is pressed, or null to hide them. */
  nextShown: null | number;
  title: string;
  version: NumberedVersion;
};

/** The history list, newest version first. */
export function historyRowsOf(
  versions: readonly NumberedVersion[],
  currentVersionId: string,
  shown: null | number,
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
  shown: null | number,
): null | { before: NumberedVersion; open: NumberedVersion; } {
  const open = versions.find((version) => version.number === shown);
  if (!open) return null;
  const before = open.number >= 2 ? versions.at(open.number - 2) : undefined;
  return before ? { open, before } : null;
}
