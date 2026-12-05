import type { InvestigationDetail } from "./experiments";

type StudyTab = { label: string; slug: string };

const TABS: StudyTab[] = [
  { slug: "", label: "Overview" },
  { slug: "/results", label: "Results" },
];
/** An ended study can be walked through for an audience, on examples switched as it goes. */
const ENDED_TABS: StudyTab[] = [...TABS, { slug: "/walkthrough", label: "Walkthrough" }];

export type InvestigationShellView =
  | {
      /** A study can be ended only while it runs. */
      canEnd: boolean;
      /** The description is not shown once the study ended. */
      description: null | string;
      ended: boolean;
      investigation: InvestigationDetail;
      kind: "ready";
      tabs: StudyTab[];
    }
  | { kind: "loading" }
  | { kind: "notFound" };

/** The study's tabs with the active one marked; Overview is active only on the study's own path. */
export function studyTabs(tabs: readonly StudyTab[], base: string, pathname: string) {
  return tabs.map((tab) => ({
    href: base + tab.slug,
    label: tab.label,
    active: tab.slug === "" ? pathname === base : pathname.startsWith(base + tab.slug),
  }));
}

/** Which of the study page's three states to draw. */
export function resolveInvestigationShell(query: {
  data: InvestigationDetail | undefined;
  isError: boolean;
  isLoading: boolean;
}): InvestigationShellView {
  if (query.isLoading) {
    return { kind: "loading" };
  }
  if (query.isError || !query.data) {
    return { kind: "notFound" };
  }
  const ended = query.data.status === "ended";
  return {
    kind: "ready",
    investigation: query.data,
    ended,
    description: ended ? null : (query.data.description ?? null),
    canEnd: !ended,
    tabs: ended ? ENDED_TABS : TABS,
  };
}
