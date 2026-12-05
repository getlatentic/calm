import type { RatingImportRow } from "./experiments";

export type ParsedRatings = { error: string } | { rows: RatingImportRow[] };

/** The rating rows in a pasted payload: a JSON array, or an object holding one under `ratings`. */
export function parseRatingImport(payload: string): ParsedRatings {
  try {
    const parsed: unknown = JSON.parse(payload);
    const rows = Array.isArray(parsed) ? parsed : (parsed as null | { ratings?: unknown })?.ratings;
    if (!Array.isArray(rows)) {
      return { error: "Expected an array of rating rows." };
    }
    return { rows: rows as RatingImportRow[] };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Invalid JSON." };
  }
}
