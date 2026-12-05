import vitest from "@vitest/eslint-plugin";
import testingLibrary from "eslint-plugin-testing-library";

/** Test files get Vitest and Testing Library rules; React renderers get both, packages without a DOM get Vitest only. */
export const vitestPreset = [
  { files: ["**/*.test.{ts,tsx}"], ...vitest.configs.recommended },
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: {
      "vitest/expect-expect": "error",
      "vitest/no-identical-title": "error",
      "vitest/consistent-test-it": ["error", { fn: "it" }],
    },
  },
];

export const testingLibraryPreset = [
  { files: ["**/*.test.tsx"], ...testingLibrary.configs["flat/react"] },
  // Its autofix turns getBy into queryBy in chained calls such as getByText(...).closest(...).
  { files: ["**/*.test.tsx"], rules: { "testing-library/prefer-presence-queries": "off" } },
];
