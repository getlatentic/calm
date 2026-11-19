import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// The renderers are drawn by any host: they take what they show as props, and where the host
// serves figures through FigureSources. So they import no router, no query client, no app.
const NOT_IN_A_RENDERER = [
  { group: ["react-router", "react-router-*"], message: "A renderer takes links as props." },
  { group: ["@tanstack/*"], message: "A renderer takes its data as props; the host fetches it." },
  { group: ["@/*", "@app/*", "firebase", "firebase/*"], message: "A renderer imports nothing of the app." },
];

export default defineConfig([
  globalIgnores(["node_modules/**", "coverage/**"]),
  {
    files: ["**/*.{ts,tsx,mts,mjs}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, reactHooks.configs["recommended-latest"]],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-restricted-imports": ["error", { patterns: NOT_IN_A_RENDERER }],
      // The figure's id is computed after mount; a state set in an effect is the plain way.
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);
