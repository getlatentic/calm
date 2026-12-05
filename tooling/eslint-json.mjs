import jsonc from "eslint-plugin-jsonc";

const CONFIG_FILES = ["**/package.json", "**/tsconfig*.json", "**/turbo.json", "**/components.json"];

/** Config files keep one key order. Data files (fixtures, recorded runs) are not linted: their key order is data. */
export const jsonPreset = [
  ...jsonc.configs["flat/recommended-with-json"].map((config) => ({ ...config, files: CONFIG_FILES })),
  ...jsonc.configs["flat/prettier"].map((config) => ({ ...config, files: CONFIG_FILES })),
  {
    files: CONFIG_FILES,
    rules: { "jsonc/sort-keys": ["error", "asc", { natural: true, caseSensitive: false }] },
  },
  {
    files: ["**/package.json"],
    rules: {
      "jsonc/sort-keys": [
        "error",
        {
          pathPattern: "^$",
          order: [
            "name",
            "private",
            "version",
            "description",
            "type",
            "workspaces",
            "packageManager",
            "scripts",
            "dependencies",
            "devDependencies",
            "peerDependencies",
            "overrides",
          ],
        },
        {
          pathPattern: "^(?:dependencies|devDependencies|peerDependencies|overrides|scripts)$",
          order: { type: "asc" },
        },
      ],
    },
  },
  {
    files: ["**/tsconfig*.json"],
    rules: { "jsonc/sort-keys": "off" },
  },
];
