export type EndStudyView =
  | { kind: "ended"; endedBy: string | null }
  | { kind: "confirming" }
  | { kind: "active" };

/** An ended study shows who ended it; an active one shows its action, or asks to confirm it. */
export function resolveEndStudy(input: {
  isEnded: boolean;
  endedBy?: string | null;
  confirming: boolean;
}): EndStudyView {
  if (input.isEnded) return { kind: "ended", endedBy: input.endedBy ?? null };
  return input.confirming ? { kind: "confirming" } : { kind: "active" };
}
