import type { SupportKind } from "./events";
import type { LessonManifest } from "./lesson";
import type { Decision, Recommendation } from "./policy";

import { type ApprovedAction, type ApprovedCatalog, findAction } from "./catalog";

export type SupportOption = {
  actionId: null | string;
  detail: string;
  recommended: boolean;
  sectionId: null | string;
  support: SupportKind;
  title: string;
};

const SUPPORT_FOR_RECOMMENDATION: Partial<Record<Recommendation["kind"], SupportKind>> = {
  offer_section_recap: "reread_section",
  remediate: "reread_section",
  offer_alternative_practice: "practice",
};

function recommendedKind(decision: Decision | null, sectionId: string): SupportKind {
  const first = (decision?.recommendations ?? [])
    .filter((r) => r.sectionId === undefined || r.sectionId === sectionId)
    .map((r) => SUPPORT_FOR_RECOMMENDATION[r.kind])
    .find((kind) => kind !== undefined);
  return first ?? "reread_section";
}

const continueOption = (sectionId: null | string): SupportOption => ({
  support: "continue",
  actionId: null,
  sectionId,
  title: "Continue",
  detail: "Return to the lesson where you left off.",
  recommended: false,
});

const ifApproved = (action: ApprovedAction | undefined, make: (a: ApprovedAction) => SupportOption): SupportOption[] =>
  action === undefined ? [] : [make(action)];

/** One option per approved action the catalog has for this lesson, in the order they are offered. */
function actionOptions(catalog: ApprovedCatalog, sectionId: string, decision: Decision | null): SupportOption[] {
  const offersNoticing = decision?.recommendations.some((r) => r.kind === "offer_noticing_support") === true;
  const reread = findAction(catalog, { kind: ["reread", "recap"], sectionId });
  const example = findAction(catalog, { kind: "worked_example" });
  const practice = findAction(catalog, { kind: ["practice", "hint"] });
  const noticing = offersNoticing ? findAction(catalog, { kind: "noticing_support" }) : undefined;
  return [
    ...ifApproved(reread, (a) => ({
      support: "reread_section",
      actionId: a.id,
      sectionId,
      title: a.label,
      detail: "Revisit the key ideas and examples from this section at your own pace.",
      recommended: false,
    })),
    ...ifApproved(example, (a) => ({
      support: "worked_example",
      actionId: a.id,
      sectionId: a.sectionId ?? null,
      title: a.label,
      detail: "Go through a full example step by step, with explanations.",
      recommended: false,
    })),
    ...ifApproved(practice, (a) => ({
      support: a.kind === "hint" ? "hint" : "practice",
      actionId: a.id,
      sectionId: a.sectionId ?? null,
      title: a.label,
      detail: "Check your understanding with a short practice.",
      recommended: false,
    })),
    ...ifApproved(noticing, (a) => ({
      support: "noticing",
      actionId: a.id,
      sectionId: null,
      title: a.label,
      detail: "A short pause to notice where your attention goes.",
      recommended: false,
    })),
  ];
}

/** Where the learner is and what is known about them when the options are built. */
export type SupportFocus = {
  decision: Decision | null;
  /** Support kinds this learner has done well with, best first: the first one on offer is recommended. */
  ranking?: readonly SupportKind[];
  sectionId: string;
};

/**
 * The options the learner is shown after a check-in or a self-caught drift. Each one points at an
 * approved action; an option with no approved action is left out, and "continue" is always there.
 */
export function supportOptions(
  manifest: LessonManifest,
  catalog: ApprovedCatalog,
  { sectionId, decision, ranking = [] }: SupportFocus,
): SupportOption[] {
  const section = manifest.sections.find((s) => s.id === sectionId) ?? manifest.sections[0];
  if (section === undefined) {
    return [continueOption(null)];
  }
  const options = [...actionOptions(catalog, section.id, decision), continueOption(section.id)];
  const wanted =
    ranking.find((kind) => options.some((o) => o.support === kind)) ?? recommendedKind(decision, section.id);
  const marked = options.some((o) => o.support === wanted) ? wanted : options[0]?.support;
  return options.map((o) => ({ ...o, recommended: o.support === marked && o.support !== "continue" }));
}
