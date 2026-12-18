const SYMBOLS: Record<string, string> = {
  times: "×",
  cdot: "·",
  div: "÷",
  pm: "±",
  leq: "≤",
  geq: "≥",
  neq: "≠",
  approx: "≈",
  pi: "π",
  sqrt: "√",
};

/**
 * A line of lesson text as plain words for a small card: the maths delimiters are dropped and the
 * common commands become their symbols. The line may end mid-formula, so unpaired delimiters go too.
 */
export function readableMath(text: string): string {
  return text
    .replace(/\\(?:text|mathrm|mathbf)\{([^}]*)\}/g, "$1")
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\([A-Za-z]+)/g, (whole, name: string) => SYMBOLS[name] ?? "")
    .replace(/\\[()[\]]|\$\$?/g, "")
    .replace(/\\[,;: ]/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
