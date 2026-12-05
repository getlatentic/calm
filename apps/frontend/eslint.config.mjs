import { defineConfig, globalIgnores } from "eslint/config";

import { reactPreset } from "../../tooling/eslint-preset.mjs";

export default defineConfig([
  globalIgnores([
    "dist/**",
    "node_modules/**",
    "coverage/**",
    "playwright-visual-report/**",
    "playwright-visual-results/**",
    "public/mediapipe/**",
  ]),
  ...reactPreset,
]);
