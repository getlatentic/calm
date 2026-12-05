export type PlanStanding = "open" | "approved" | "rejected" | "withdrawn";

export type PlanMenuAction = "withdraw" | "rewrite";

/** Any status that is not approved, rejected or withdrawn is a plan still waiting on its teacher. */
export function standingOf(versionStatus: string | undefined): PlanStanding {
  switch (versionStatus) {
    case "approved":
    case "rejected":
    case "withdrawn":
      return versionStatus;
    default:
      return "open";
  }
}

/** The date part of an ISO time, led by a space so it can follow a word; empty when there is none. */
export function dayOf(iso?: string | null): string {
  return iso ? ` ${iso.slice(0, 10)}` : "";
}

export function approvedNotice(approvedAt?: string | null): string {
  return `Approved${dayOf(approvedAt)}. The class materials are unlocked.`;
}

export function closedNotice(
  standing: "rejected" | "withdrawn",
  closedAt?: string | null,
): string {
  const when = dayOf(closedAt);
  return standing === "withdrawn"
    ? `Approval withdrawn${when}. Nothing new can be made from this version. Materials already made from it stay as they are.`
    : `Rejected${when}. Nothing can be made from this version.`;
}

/** What the "···" menu offers: approval can be taken back, and a lesson can have a new plan written until the plan is closed. */
export function planMenuActions(
  standing: PlanStanding,
  hasLesson: boolean,
): PlanMenuAction[] {
  const closed = standing === "rejected" || standing === "withdrawn";
  return [
    ...(standing === "approved" ? ["withdraw" as const] : []),
    ...(hasLesson && !closed ? ["rewrite" as const] : []),
  ];
}
