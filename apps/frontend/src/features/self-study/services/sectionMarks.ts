import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

type Support = StrategyInNote["support"];

const CHOSEN: Partial<Record<Support, string>> = {
  worked_example: "a worked example",
  reread_section: "reread this section",
  practice: "a practice question",
  hint: "a hint",
};

const DONE_LABEL: Partial<Record<Support, string>> = {
  worked_example: "I’ve worked through it",
  reread_section: "I’ve reread it",
};

export type StrategyFooter = { kind: "done" } | { kind: "finish"; label: string } | { kind: "none" };

export type SectionMarksView =
  { footer: StrategyFooter; kind: "chosen"; tag: string } | { kind: "plain"; lastRead: boolean };

function footerOf(strategy: StrategyInNote, canFinish: boolean): StrategyFooter {
  if (strategy.finished) {
    return { kind: "done" };
  }
  const label = DONE_LABEL[strategy.support];
  if (label !== undefined && canFinish) {
    return { kind: "finish", label };
  }
  return { kind: "none" };
}

/** What the section shows around its content: a plain section, or one carrying the support the learner chose. */
export function sectionMarksView(
  lastRead: boolean,
  strategy: null | StrategyInNote,
  canFinish: boolean,
): SectionMarksView {
  if (strategy === null) {
    return { kind: "plain", lastRead };
  }
  return {
    kind: "chosen",
    tag: `You chose this: ${CHOSEN[strategy.support] ?? strategy.label}`,
    footer: footerOf(strategy, canFinish),
  };
}
