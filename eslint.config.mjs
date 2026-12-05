import { defineConfig, globalIgnores } from "eslint/config";

import { jsonPreset } from "./tooling/eslint-json.mjs";

// Lints the JSON files at the root and in each workspace. TypeScript is linted by each package's own config.
export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/dist/**",
    "**/coverage/**",
    "**/package-lock.json",
    "apps/backend/**",
    "design-review/**",
    ".claude/**",
    "packages/calm-study/**",
  ]),
  ...jsonPreset,
]);
