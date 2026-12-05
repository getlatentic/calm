/** Size and shape limits for one unit of code: a function, a branch, a parameter list. */
export const unitLimits = {
  complexity: ["error", 10],
  "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
  "max-params": ["error", 4],
  "max-depth": ["error", 3],
};
