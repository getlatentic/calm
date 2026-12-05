import perfectionist from "eslint-plugin-perfectionist";

const NEWLINES_BETWEEN_GROUPS = 1;

/** Imports, object keys, JSX props, unions, interfaces, enums and exports in one predictable order. */
export const orderingPreset = [
  perfectionist.configs["recommended-natural"],
  {
    rules: {
      // Declarations stay in define-before-use order, and Set or Map order is iteration order.
      "perfectionist/sort-modules": "off",
      // Key order is behaviour in cva variants, class merging and anything iterated with Object.entries.
      "perfectionist/sort-objects": "off",
      "perfectionist/sort-sets": "off",
      "perfectionist/sort-maps": "off",
      "perfectionist/sort-jsx-props": [
        "error",
        {
          type: "natural",
          customGroups: [
            { groupName: "reserved", elementNamePattern: "^(key|ref)$" },
            { groupName: "callback", elementNamePattern: "^on[A-Z]" },
          ],
          groups: ["reserved", "shorthand-prop", "prop", "callback"],
        },
      ],
      "perfectionist/sort-imports": [
        "error",
        {
          type: "natural",
          newlinesBetween: NEWLINES_BETWEEN_GROUPS,
          groups: [
            "type-import",
            ["value-builtin", "value-external"],
            "type-internal",
            "value-internal",
            ["type-parent", "type-sibling", "type-index"],
            ["value-parent", "value-sibling", "value-index"],
            "side-effect",
            "unknown",
          ],
        },
      ],
    },
  },
];
