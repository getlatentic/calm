import jsxA11y from "eslint-plugin-jsx-a11y";
import unicorn from "eslint-plugin-unicorn";

export const a11yPreset = [
  { files: ["src/**/*.tsx"], ...jsxA11y.flatConfigs.recommended },
  {
    files: ["src/**/*.tsx"],
    rules: {
      "jsx-a11y/label-has-associated-control": [
        "error",
        { controlComponents: ["Checkbox", "Switch", "RadioGroupItem"], depth: 6 },
      ],
    },
  },
];

/** Unicorn is applied selectively: rules that catch real mistakes or enforce one idiom, not taste. */
export const unicornPreset = [
  {
    plugins: { unicorn },
    rules: {
      "unicorn/error-message": "error",
      "unicorn/no-await-expression-member": "error",
      "unicorn/no-instanceof-builtins": "error",
      "unicorn/no-negated-condition": "error",
      "unicorn/prefer-array-find": "error",
      "unicorn/prefer-array-some": "error",
      "unicorn/prefer-includes": "error",
      "unicorn/prefer-node-protocol": "error",
      "unicorn/prefer-number-properties": "error",
      "unicorn/prefer-string-slice": "error",
      "unicorn/prefer-ternary": "off",
      "unicorn/throw-new-error": "error",
    },
  },
];
