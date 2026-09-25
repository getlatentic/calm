import { PartField } from "./types";

/** A field's name as a reader sees it: `worked_examples` reads "Worked examples". */
export function fieldTitle(name: string): string {
  const words = name.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The fields to draw: the spec's, in its order; the part's own keys while the spec loads. */
export function fieldsOf(part: Record<string, unknown>, parts: PartField[] | null): PartField[] {
  if (parts) return parts;
  return Object.keys(part).map((name) => ({
    name,
    description: name,
    type: Array.isArray(part[name]) ? "list" : "markdown",
    required: true,
  }));
}
