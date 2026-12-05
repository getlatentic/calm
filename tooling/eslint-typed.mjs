import tseslint from "typescript-eslint";

/** Type-aware rules; they run in each package against its own tsconfig. */
export const typedPreset = [
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  { languageOptions: { parserOptions: { projectService: true } } },
];

/** Settings that follow typedPreset in the final config. */
export const typedChoices = {
  // A number in a template string is unambiguous; null, undefined and objects are still reported.
  "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
  // `() => doIt()` for a void callback is idiomatic.
  "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
};
