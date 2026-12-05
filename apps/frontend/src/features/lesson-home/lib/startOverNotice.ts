import { summariseStartOver } from "./startOver";

const BLOCKED: [RegExp, string][] = [
  [/study ran on this lesson/, "This is one of the study's own lessons, so it cannot be cleared."],
];

const blockedText = (reasons: string[]): string =>
  reasons.map((reason) => BLOCKED.find(([pattern]) => pattern.test(reason))?.[1] ?? reason).join(" ");

/** What the start-over panel says about the check: why it cannot, what it would clear, or nothing yet. */
export type StartOverNotice =
  { kind: "blocked"; text: string } | { kind: "clears"; summary: string } | { kind: "none" };

export type StartOverPreview = { blocked: string[]; counts: Record<string, number> };

export function startOverNoticeOf(preview: StartOverPreview | undefined): StartOverNotice {
  if (!preview) {
    return { kind: "none" };
  }
  if (preview.blocked.length > 0) {
    return { kind: "blocked", text: blockedText(preview.blocked) };
  }
  return { kind: "clears", summary: summariseStartOver(preview.counts) };
}

/** The lesson can be cleared only when the check allows it and found something to clear. */
export const canClear = (notice: StartOverNotice): boolean => notice.kind === "clears" && notice.summary !== "";

export function clearsText(summary: string): string {
  const what = summary
    ? `This clears what was made for the lesson: ${summary}. `
    : "Nothing was made for this lesson yet. ";
  return `${what}The lesson and your class stay. This cannot be undone.`;
}
