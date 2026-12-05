import type { ExperimentDetail } from "./experiments";

type LifecycleStage = "evaluate" | "execute" | "report" | "setup";

export type Tab = {
  /** Long-form rater-/teacher-friendly hint shown in the tab's hover tooltip. */
  hint: string;
  label: string;
  slug: string;
  /** Which lifecycle stage the tab belongs to — small tag rendered under the label. */
  stage: LifecycleStage;
};

/**
 * Tabs are ordered to mirror the experiment lifecycle (setup → execute →
 * evaluate → report). Each tab carries an explicit lifecycle stage so the user
 * can see where the tab fits in the workflow, not just what it does.
 */
const TABS: readonly Tab[] = [
  { slug: "", label: "Overview", hint: "Study context and readiness", stage: "setup" },
  {
    slug: "/h1",
    label: "H1 setup",
    hint: "Hypothesis 1 — curriculum alignment (conditions C0–C4)",
    stage: "setup",
  },
  {
    slug: "/h2",
    label: "H2 setup",
    hint: "Hypothesis 2 — personalisation (P0 base vs P1 personalised)",
    stage: "setup",
  },
  {
    slug: "/run",
    label: "Test",
    hint: "Run a test (an end-to-end execution of the experiment pipeline)",
    stage: "execute",
  },
  { slug: "/live", label: "Live", hint: "Watch a running execution", stage: "execute" },
  {
    slug: "/raters",
    label: "Raters",
    hint: "Assign expert raters to H1 lesson, H2 focal cases, and audit items",
    stage: "evaluate",
  },
  {
    slug: "/results",
    label: "Results",
    hint: "Expert-rater statistics and progress",
    stage: "evaluate",
  },
  {
    slug: "/story",
    label: "Story",
    hint: "Per-learner journey narrative",
    stage: "report",
  },
  {
    slug: "/compare",
    label: "Compare",
    hint: "Side-by-side C0–C3 / base-vs-P1 view",
    stage: "report",
  },
];

/** End Study is destructive — only surfaced on safe surfaces (away from Live monitor). */
export const END_STUDY_ALLOWED_SLUGS: ReadonlySet<string> = new Set(["", "/results"]);

/** What an ended experiment can still be opened for: nothing runs, so no Test or Live. */
const ENDED_TAB_LABEL: Record<string, null | string> = {
  "/h1": "H1",
  "/h2": "H2",
  "/run": null,
  "/live": null,
};

export function tabsFor(isEnded: boolean): Tab[] {
  if (!isEnded) {
    return [...TABS];
  }
  return TABS.flatMap((tab) => {
    if (!(tab.slug in ENDED_TAB_LABEL)) {
      return [tab];
    }
    const label = ENDED_TAB_LABEL[tab.slug];
    return label ? [{ ...tab, label }] : [];
  });
}

/**
 * Friendly breadcrumb labels for the read-only preview sub-routes that aren't
 * in the tab bar (e.g. `/lesson-plan`, `/assessment`, `/c0`–`/c3`). When the
 * current path matches one of these, the breadcrumb's trailing crumb shows the
 * label and the tab bar shows no active tab.
 */
const PREVIEW_ROUTE_LABEL: Record<string, string> = {
  "/lesson-plan": "Lesson plan",
  "/assessment": "Exit assessment",
  "/c0": "C0 pack",
  "/c1": "C1 pack",
  "/c2": "C2 pack",
  "/c3": "C3 pack",
};

/**
 * Coarse lifecycle state of the *real* study. Crucially, "Evaluated" advances only
 * on expert ratings (evaluation_mode live/mixed) — a synthetic-only dry run does NOT
 * advance it; that shows as the orthogonal "Rehearsed" chip instead.
 */
export function lifecycleIndex(experiment: ExperimentDetail | undefined): number {
  if (experiment?.lifecycle_status === "ended") {
    return 4;
  }
  const mode = experiment?.evaluation_mode;
  if (mode === "live" || mode === "mixed") {
    return 3;
  }
  const executions = experiment?.executions ?? [];
  if (executions.some((e) => /run|queue|pending|progress/i.test(e.status))) {
    return 1;
  }
  if (executions.some((e) => /succeed|complete|done/i.test(e.status))) {
    return 2;
  }
  return 0;
}

/** The tab that owns the path: the most specific match, or null for a preview sub-route. */
export function activeTabSlug(tabs: readonly Tab[], base: string, pathname: string): null | string {
  return tabs.reduce<null | string>((best, tab) => {
    const href = base + tab.slug;
    const match = tab.slug === "" ? pathname === base : pathname.startsWith(href);
    if (!match) {
      return best;
    }
    if (best === null) {
      return tab.slug;
    }
    return tab.slug.length >= best.length ? tab.slug : best;
  }, null);
}

/** The breadcrumb label of a preview sub-route (`/lesson-plan`, `/c0`), when the path is one. */
export function previewRouteLabel(base: string, pathname: string): string | undefined {
  const segment = pathname.slice(base.length).split("/")[1];
  return segment ? PREVIEW_ROUTE_LABEL[`/${segment}`] : undefined;
}
