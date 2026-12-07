import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** Where the backend seed writes each persona's access code (`teacher-1`, `admin`, ...). */
export const SEED_CODES_FILE = path.resolve(__dirname, "..", "..", "backend", ".seed-codes.json");

/** The seeded personas' access codes; none until `seed_all.py` has run. */
export function seedCodes(): Partial<Record<string, string>> {
  if (!existsSync(SEED_CODES_FILE)) {
    return {};
  }
  return JSON.parse(readFileSync(SEED_CODES_FILE, "utf8")) as Partial<Record<string, string>>;
}
