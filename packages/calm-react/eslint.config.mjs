import { defineConfig, globalIgnores } from "eslint/config";

import { reactPreset } from "../../tooling/eslint-preset.mjs";

// The renderers are drawn by any host: they take what they show as props, and where the host
// serves figures through FigureSources. So they import no router, no query client, no app.
const NOT_IN_A_RENDERER = [
  { group: ["react-router", "react-router-*"], message: "A renderer takes links as props." },
  { group: ["@tanstack/*"], message: "A renderer takes its data as props; the host fetches it." },
  { group: ["@/*", "@app/*"], message: "A renderer imports nothing of the app." },
];

export default defineConfig([
  globalIgnores(["node_modules/**", "coverage/**"]),
  ...reactPreset,
  { rules: { "no-restricted-imports": ["error", { patterns: NOT_IN_A_RENDERER }] } },
]);
