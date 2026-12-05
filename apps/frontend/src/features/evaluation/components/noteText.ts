/** A saved note field as the text box holds it: the text, or nothing when none was saved. */
export const noteText = (value: unknown): string => (typeof value === "string" ? value : "");
