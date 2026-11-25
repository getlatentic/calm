import { findAction, type ApprovedCatalog } from "./catalog";
import type { SupportKind } from "./events";
import type { LessonManifest } from "./lesson";
import type { Decision } from "./policy";

export interface SupportOption {
  support: SupportKind;
  actionId: string | null;
  sectionId: string | null;
  title: string;
  detail: string;
  recommended: boolean;
}

function recommendedKind(decision: Decision | null, sectionId: string): SupportKind {
  for (const r of decision?.recommendations ?? []) {
    if (r.sectionId !== undefined && r.sectionId !== sectionId) continue;
    if (r.kind === "offer_section_recap" || r.kind === "remediate") return "reread_section";
    if (r.kind === "offer_alternative_practice") return "practice";
  }
  return "reread_section";
}

/**
 * The options the learner is shown after a check-in or a self-caught drift. Each one points at an
 * approved action; an option with no approved action is left out, and "continue" is always there.
 */
export function supportOptions(
  manifest: LessonManifest,
  catalog: ApprovedCatalog,
  currentSectionId: string,
  decision: Decision | null,
  /** Support kinds this learner has done well with, best first: the first one on offer is recommended. */
  ranking: readonly SupportKind[] = [],
): SupportOption[] {
  const section = manifest.sections.find((s) => s.id === currentSectionId) ?? manifest.sections[0];
  if (section === undefined) return [{ support: "continue", actionId: null, sectionId: null, title: "Continue", detail: "Return to the lesson where you left off.", recommended: false }];
  const options: SupportOption[] = [];
  const reread = findAction(catalog, { kind: ["reread", "recap"], sectionId: section.id });
  if (reread !== undefined) {
    options.push({ support: "reread_section", actionId: reread.id, sectionId: section.id, title: reread.label, detail: "Revisit the key ideas and examples from this section at your own pace.", recommended: false });
  }
  const example = findAction(catalog, { kind: "worked_example" });
  if (example !== undefined) {
    options.push({ support: "worked_example", actionId: example.id, sectionId: example.sectionId ?? null, title: example.label, detail: "Go through a full example step by step, with explanations.", recommended: false });
  }
  const practice = findAction(catalog, { kind: ["practice", "hint"] });
  if (practice !== undefined) {
    options.push({ support: practice.kind === "hint" ? "hint" : "practice", actionId: practice.id, sectionId: practice.sectionId ?? null, title: practice.label, detail: "Check your understanding with a short practice.", recommended: false });
  }
  const noticing = decision?.recommendations.some((r) => r.kind === "offer_noticing_support") ? findAction(catalog, { kind: "noticing_support" }) : undefined;
  if (noticing !== undefined) {
    options.push({ support: "noticing", actionId: noticing.id, sectionId: null, title: noticing.label, detail: "A short pause to notice where your attention goes.", recommended: false });
  }
  options.push({ support: "continue", actionId: null, sectionId: section.id, title: "Continue", detail: "Return to the lesson where you left off.", recommended: false });

  const wanted = ranking.find((kind) => options.some((o) => o.support === kind)) ?? recommendedKind(decision, section.id);
  const marked = options.some((o) => o.support === wanted) ? wanted : options[0]?.support;
  return options.map((o) => ({ ...o, recommended: o.support === marked && o.support !== "continue" }));
}
