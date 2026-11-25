import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// The agent is plain TypeScript: it imports no framework, no router and nothing of the app, and it
// reads no clock or network itself. The host supplies those.
const NOT_IN_THE_AGENT = [
  { group: ["react", "react-*", "preact", "preact/*"], message: "The agent is framework-free; a host draws it." },
  { group: ["@/*", "@app/*"], message: "The agent imports nothing of the app." },
];

export default defineConfig([
  globalIgnores(["node_modules/**", "coverage/**"]),
  {
    files: ["**/*.{ts,mts,mjs}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "no-restricted-imports": ["error", { patterns: NOT_IN_THE_AGENT }],
    },
  },
]);
