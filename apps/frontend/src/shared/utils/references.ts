export type ParsedReference = { label: string; recordId: null | string };

/** A record id leads a reference as `ch09-b027: ` or `ch09-b030-i01: `. */
const RECORD_ID = /^[a-z]{2,}\d+-[\w-]+$/i;

/** Splits "head (inner)" at its closing bracket; null when the text does not end in a bracket pair. */
function splitTrailingBracket(text: string): null | { head: string; inner: string } {
  const trimmed = text.trimEnd();
  const open = trimmed.lastIndexOf("(");
  if (open === -1 || !trimmed.endsWith(")")) return null;
  const inner = trimmed.slice(open + 1, -1);
  if (inner.includes(")")) return null;
  return { head: trimmed.slice(0, open).trimEnd(), inner };
}

function parseLeadingId(ref: string): null | ParsedReference {
  const colon = ref.indexOf(":");
  const recordId = ref.slice(0, colon);
  const rest = ref.slice(colon + 1);
  if (colon === -1 || !RECORD_ID.test(recordId) || rest === rest.trimStart()) return null;
  const label = splitTrailingBracket(rest)?.head ?? rest;
  return { label: label.trim(), recordId };
}

/**
 * Splits a reference into its human label and the textbook record id (if present). Two forms
 * are read: "Chapter 2: Highest common factor (ch02-b005)", and the engine's
 * "ch02-b005: Chapter 2: Highest common factor (exposition)", where the trailing bracket
 * names the kind of passage and is dropped.
 */
export function parseReference(ref: string): ParsedReference {
  const leading = parseLeadingId(ref);
  if (leading) return leading;
  const bracket = splitTrailingBracket(ref);
  if (bracket && bracket.inner.length > 0) return { label: bracket.head.trim(), recordId: bracket.inner.trim() };
  return { label: ref.trim(), recordId: null };
}

/**
 * Collapses a flat reference list to unique chapter-level labels — dropping the many
 * per-chunk record ids (ch02-b001, b002, …) that otherwise blow up the references list.
 */
export function dedupeReferenceLabels(refs: string[]): string[] {
  const labels = refs.map((ref) => parseReference(ref).label).filter(Boolean);
  return [...new Set(labels)];
}

/** A chapter and the individual source records cited from it. */
export type ReferenceGroup = {
  label: string;
  records: { raw: string; recordId: string; }[];
};

/**
 * Groups a flat reference list by chapter label, collecting each chapter's source
 * record ids — so the UI can show one collapsible entry per chapter, expandable to
 * its individual (clickable) source chunks.
 */
export function groupReferencesByChapter(refs: string[]): ReferenceGroup[] {
  const groups = new Map<string, ReferenceGroup>();
  refs.forEach((ref) => {
    const { label, recordId } = parseReference(ref);
    const key = label || ref;
    const group = groups.get(key) ?? { label: key, records: [] };
    if (recordId && !group.records.some((r) => r.recordId === recordId)) {
      group.records.push({ recordId, raw: ref });
    }
    groups.set(key, group);
  });
  return [...groups.values()];
}
