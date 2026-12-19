const MARKDOWN_MARKS = /[*_`#>]+/g;

/** The first line of what the agent said along the way, with its markdown marks removed: the label of the collapsed row. */
export function minorSummary(text: string): string {
  const first = text.split("\n").find((line) => line.trim() !== "") ?? "";
  return first
    .replace(MARKDOWN_MARKS, "")
    .replace(/^\s*[-•]\s+/, "")
    .trim();
}
