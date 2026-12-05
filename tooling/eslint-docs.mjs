import commentsPlugin from "@eslint-community/eslint-plugin-eslint-comments/configs";
import jsdoc from "eslint-plugin-jsdoc";

/** JSDoc describes behaviour, not types; disable comments must say why; comments follow one style. */
export const docsPreset = [
  jsdoc.configs["flat/recommended-typescript-error"],
  commentsPlugin.recommended,
  {
    rules: {
      "jsdoc/require-jsdoc": "off",
      "jsdoc/require-param": "off",
      "jsdoc/require-returns": "off",
      "jsdoc/require-param-description": "off",
      "jsdoc/require-returns-description": "off",
      "jsdoc/no-types": "error",
      "jsdoc/check-tag-names": "error",
      "@eslint-community/eslint-comments/require-description": ["error", { ignore: [] }],
      "@eslint-community/eslint-comments/disable-enable-pair": ["error", { allowWholeFile: false }],
      "@eslint-community/eslint-comments/no-unused-disable": "error",
      "spaced-comment": ["error", "always", { markers: ["/"] }],
      "no-warning-comments": ["error", { terms: ["todo", "fixme", "xxx", "hack"], location: "start" }],
      "no-inline-comments": "error",
      "capitalized-comments": [
        "error",
        "always",
        { ignoreConsecutiveComments: true, ignorePattern: "eslint|istanbul|c8|v8|prettier|vitest|pragma" },
      ],
    },
  },
];
