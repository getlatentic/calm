export type ParsedReference = { label: string; recordId: string | null };

/**
 * Splits a reference string like "Chapter 2: Highest common factor … (ch02-b005)"
 * into its human label and the trailing textbook record id (if present).
 */
export function parseReference(ref: string): ParsedReference {
  const match = ref.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (match) return { label: match[1].trim(), recordId: match[2].trim() };
  return { label: ref.trim(), recordId: null };
}

/**
 * Collapses a flat reference list to unique chapter-level labels — dropping the many
 * per-chunk record ids (ch02-b001, b002, …) that otherwise blow up the references list.
 */
export function dedupeReferenceLabels(refs: string[]): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const ref of refs) {
    const { label } = parseReference(ref);
    if (label && !seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels;
}
