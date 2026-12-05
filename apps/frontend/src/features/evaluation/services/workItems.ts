import type { EvaluationHypothesis, WorkItem, WorkKind } from "../types";

/** What each kind of work is called to a rater: plain words that never unblind the study. */
export const WORK_KIND_LABEL: Record<WorkKind, string> = {
  revision_note: "Revision note review",
  learner_comparison: "Learner comparison",
  source_check: "Source check",
};

const WORK_KIND_PATH: Record<WorkKind, string> = {
  revision_note: "h1",
  learner_comparison: "h2",
  source_check: "audit",
};

/** Where a rater opens the item. */
export const workItemHref = (item: WorkItem) => `/research/rater/${WORK_KIND_PATH[item.kind]}/${item.item_id}`;

/** The kind of work a hypothesis's queue page holds. */
export const workKindOf = (hypothesis: EvaluationHypothesis): WorkKind =>
  hypothesis === "H1" ? "revision_note" : "learner_comparison";
