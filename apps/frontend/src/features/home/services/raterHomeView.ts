import type { LandingCard } from "../components/RoleParts";

/** The assignment counts a rater's home needs; the audit lines say who adjudicates. */
export type RaterQueue = {
  audit: readonly { is_adjudicator?: boolean | null }[];
  h1: readonly unknown[];
  h2: readonly unknown[];
};

export type RaterHomeView = { cards: LandingCard[]; kind: "queues" } | { kind: "loading" } | { kind: "noAssignments" };

// Rater-facing task wording only — no hypothesis ids, condition codes (C0–C3 /
// P0–P1), or base/personalised roles: those would unblind the study design.
const H1_CARD = {
  href: "/research/rater/h1",
  label: "Revision-note reviews",
  body: "Rate each candidate revision note against its lesson plan.",
};
const H2_CARD = {
  href: "/research/rater/h2",
  label: "Learner comparisons",
  body: "Rate the candidate revision notes prepared for each focal learner.",
};
const AUDIT_CARD = {
  href: "/research/rater/audit",
  label: "Source-grounding audit",
  body: "Score the per-excerpt source-fidelity claims.",
};

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

function auditCard(audit: RaterQueue["audit"]): LandingCard {
  const adjudicators = audit.filter((line) => line.is_adjudicator).length;
  const items = plural(audit.length, "item");
  const detail = adjudicators > 0 ? `${items} (${adjudicators} as adjudicator)` : `${items} assigned`;
  return { ...AUDIT_CARD, body: `${detail} · ${AUDIT_CARD.body}` };
}

/** One card for each queue that has assignments. */
function raterCards(queue: RaterQueue | undefined): LandingCard[] {
  if (!queue) {
    return [];
  }
  const cards: LandingCard[] = [];
  if (queue.h1.length > 0) {
    cards.push({ ...H1_CARD, body: `${plural(queue.h1.length, "lesson")} assigned · ${H1_CARD.body}` });
  }
  if (queue.h2.length > 0) {
    cards.push({ ...H2_CARD, body: `${plural(queue.h2.length, "focal learner")} assigned · ${H2_CARD.body}` });
  }
  if (queue.audit.length > 0) {
    cards.push(auditCard(queue.audit));
  }
  return cards;
}

export function resolveRaterHome(isLoading: boolean, queue: RaterQueue | undefined): RaterHomeView {
  if (isLoading) {
    return { kind: "loading" };
  }
  const cards = raterCards(queue);
  return cards.length === 0 ? { kind: "noAssignments" } : { kind: "queues", cards };
}
