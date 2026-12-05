export type EndStudyView = { endedBy: null | string; kind: "ended" } | { kind: "active" } | { kind: "confirming" };

/** An ended study shows who ended it; an active one shows its action, or asks to confirm it. */
export function resolveEndStudy(input: {
  confirming: boolean;
  endedBy?: null | string;
  isEnded: boolean;
}): EndStudyView {
  if (input.isEnded) {
    return { kind: "ended", endedBy: input.endedBy ?? null };
  }
  return input.confirming ? { kind: "confirming" } : { kind: "active" };
}
