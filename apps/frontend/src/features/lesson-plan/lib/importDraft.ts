/** What the teacher has given to import: pasted text, a file, or both. */
export type ImportDraft = { file: File | null; text: string; };

/** There is something to import once the text, trimmed, or a file is there. */
export const canImport = ({ text, file }: ImportDraft): boolean => Boolean(text.trim() || file);

/** What goes to the server: the trimmed text when there is any, and the file when there is one. */
export const documentOf = ({ text, file }: ImportDraft): { file?: File; text?: string; } => ({
  text: text.trim() || undefined,
  file: file ?? undefined,
});

export const importLabel = (isPending: boolean): string => (isPending ? "Writing the plan…" : "Import the plan");
