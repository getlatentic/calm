import { defineConfig, globalIgnores } from "eslint/config";

import { strictPreset } from "../../tooling/eslint-preset.mjs";

// The agent is plain TypeScript: it imports no framework, no router and nothing of the app, and it
// reads no clock or network itself. The host supplies those.
const NOT_IN_THE_AGENT = [
  { group: ["react", "react-*", "preact", "preact/*"], message: "The agent is framework-free; a host draws it." },
  { group: ["@/*", "@app/*"], message: "The agent imports nothing of the app." },
];

export default defineConfig([
  globalIgnores(["node_modules/**", "coverage/**"]),
  ...strictPreset,
  { rules: { "no-restricted-imports": ["error", { patterns: NOT_IN_THE_AGENT }] } },
]);
