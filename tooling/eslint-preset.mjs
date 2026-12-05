import js from "@eslint/js";
import { configs, plugins } from "eslint-config-airbnb-extended";
import reactHooks from "eslint-plugin-react-hooks";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";

import { a11yPreset, unicornPreset } from "./eslint-a11y.mjs";
import { boundariesPreset } from "./eslint-boundaries.mjs";
import { docsPreset } from "./eslint-docs.mjs";
import { jsxLogicRules, propCountRules } from "./eslint-jsx-logic.mjs";
import { unitLimits } from "./eslint-limits.mjs";
import { orderingPreset } from "./eslint-ordering.mjs";
import { typedChoices, typedPreset, untypedPreset } from "./eslint-typed.mjs";
import { testingLibraryPreset, vitestPreset } from "./eslint-tests.mjs";

const airbnb = [
  plugins.stylistic,
  plugins.importX,
  plugins.typescriptEslint,
  ...configs.base.recommended,
  ...configs.base.typescript,
];

// Formatting is Prettier's job and the bundler resolves imports, so these Airbnb rules stay off.
const formattingAndResolutionOff = Object.fromEntries(
  airbnb
    .flatMap((config) => Object.keys(config.rules ?? {}))
    .filter((name) => name.startsWith("@stylistic/"))
    .concat(["import-x/no-unresolved", "import-x/extensions", "import-x/prefer-default-export"])
    .map((name) => [name, "off"]),
);

const projectChoices = {
  "@typescript-eslint/consistent-type-definitions": ["error", "type"],
  "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
  "no-use-before-define": "off",
  "@typescript-eslint/no-use-before-define": [
    "error",
    { functions: true, variables: true, classes: true, typedefs: false },
  ],
  "no-void": ["error", { allowAsStatement: true }],
  "sonarjs/prefer-read-only-props": "off",
  // Its autofix drops assertions the compiler needs (`undefined as Actor | undefined`), so it is not applied.
  "@typescript-eslint/no-unnecessary-type-assertion": "off",
};

const DEV_DEPENDENCY_FILES = [
  "**/*.test.{ts,tsx}",
  "**/*.config.{ts,mjs,js}",
  "**/vitest.setup.ts",
  "**/test/**",
  "**/tests/**",
  "**/testing/**",
  "**/*.stories.tsx",
];

const SOURCE = "src/**/*.{ts,tsx,mts}";
const TESTS = "**/*.test.{ts,tsx}";

/** Strict base for any TypeScript package: ESLint recommended, typescript-eslint strict, SonarJS, Airbnb base, unit limits. */
export const strictPreset = [
  js.configs.recommended,
  sonarjs.configs.recommended,
  ...airbnb,
  ...typedPreset,
  { files: ["**/*.{ts,tsx,mts,mjs}"], languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  { files: ["**/*.cjs"], languageOptions: { sourceType: "commonjs", globals: globals.node } },
  { rules: { ...formattingAndResolutionOff, ...typedChoices, ...projectChoices, curly: ["error", "all"] } },
  ...untypedPreset,
  { files: [SOURCE], ignores: [TESTS], rules: unitLimits },
  {
    files: DEV_DEPENDENCY_FILES,
    rules: { "import-x/no-extraneous-dependencies": ["error", { devDependencies: true }] },
  },
  ...orderingPreset,
  ...docsPreset,
  ...unicornPreset,
  ...boundariesPreset,
  ...vitestPreset,
];

/** React packages add the hooks rules and the rules that keep logic out of JSX. */
export const reactPreset = [
  ...strictPreset,
  reactHooks.configs.flat.recommended,
  ...a11yPreset,
  ...testingLibraryPreset,
  { rules: { "react-hooks/set-state-in-effect": "off" } },
  {
    files: ["src/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    rules: { "no-restricted-syntax": ["error", ...jsxLogicRules, ...propCountRules] },
  },
];
