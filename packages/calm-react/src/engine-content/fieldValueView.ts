import type { PartField } from "../content-types";

export type Row = Record<string, unknown>;

/** How one field's value is drawn: as a group of fields, a list of items, a bullet list, yes or no, or text. */
export type FieldValueView =
  | { entries: string[]; kind: "bullets" }
  | { kind: "group"; row: Row }
  | { kind: "items"; rows: Row[] }
  | { kind: "text"; text: string }
  | { kind: "yesNo"; yes: boolean };

export const yesNoText = (yes: boolean): string => (yes ? "Yes" : "No");

export function fieldValueView(field: PartField, value: unknown): FieldValueView {
  if (field.type === "group" && value && typeof value === "object") {
    return { kind: "group", row: value as Row };
  }
  if (field.type === "items" && Array.isArray(value)) {
    return { kind: "items", rows: value as Row[] };
  }
  if (Array.isArray(value)) {
    return { kind: "bullets", entries: value.map(String) };
  }
  if (field.type === "yes_no") {
    return { kind: "yesNo", yes: Boolean(value) };
  }
  return { kind: "text", text: String(value) };
}
