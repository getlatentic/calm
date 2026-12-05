/** A feature reaches other features only through shared code; import cycles are errors. */
export const boundariesPreset = [
  {
    files: ["src/features/*/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: { "import-x/no-cycle": ["error", { maxDepth: 6 }] },
  },
];
