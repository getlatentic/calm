import type { BlindingKeyRow } from "../types";

const HEADER = [
  "rater_name",
  "rater_id",
  "hypothesis",
  "group",
  "packet_code",
  "candidate_label",
  "condition_code",
] as const;

const quote = (value: unknown) => `"${String(value).replaceAll('"', '""')}"`;

export function blindingKeyCsv(rows: BlindingKeyRow[]): string {
  const lines = rows.map((row) => HEADER.map((column) => quote(row[column])).join(","));
  return [HEADER.join(","), ...lines].join("\n");
}
