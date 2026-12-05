import type { ExperimentDetail } from "./experiments";
import {
  END_STUDY_ALLOWED_SLUGS,
  activeTabSlug,
  lifecycleIndex,
  previewRouteLabel,
  tabsFor,
  type Tab,
} from "./experimentTabs";

const STAGE_ENDED = 4;
const STAGE_RUNNING = 1;

export type ShellTab = { href: string; label: string; hint: string; active: boolean; gapBefore: boolean };

export type ExperimentShellModel = {
  base: string;
  isEnded: boolean;
  running: boolean;
  isSandbox: boolean;
  experimentCode: string;
  /** The ended experiment has no test to run or watch. */
  showRunLink: boolean;
  runHref: string;
  runLabel: string;
  /** A synthetic dry run has produced proxy ratings; orthogonal to the lifecycle. */
  rehearsed: boolean;
  /** The classroom context (grade · subject), the study's scope. */
  workspaceLabel: string;
  /** Never the raw plan_version_id, which reads as a leaked internal id. */
  lessonTitle: string;
  tabs: ShellTab[];
  showEndStudyControl: boolean;
  trailingLabel: string | undefined;
};

type TabSpec = Tab;

const shellTabs = (tabs: TabSpec[], base: string, activeSlug: string | null): ShellTab[] =>
  tabs.map((tab, index) => ({
    href: base + tab.slug,
    label: tab.label,
    hint: tab.hint,
    active: tab.slug === activeSlug,
    gapBefore: index > 0 && tabs[index - 1].stage !== tab.stage,
  }));

const REHEARSED_MODES = new Set(["synthetic", "mixed"]);

const workspaceLabelOf = (experiment: ExperimentDetail | undefined): string =>
  [experiment?.grade_level ?? experiment?.class_name, experiment?.subject_name]
    .filter(Boolean)
    .join(" · ");

/** The experiment's own facts the header shows, with a fallback for each when it has not loaded. */
function experimentFacts(experiment: ExperimentDetail | undefined, experimentId: string) {
  return {
    isSandbox: Boolean(experiment?.is_sandbox),
    experimentCode: experiment?.experiment_code ?? experimentId,
    rehearsed: REHEARSED_MODES.has(experiment?.evaluation_mode ?? ""),
    workspaceLabel: workspaceLabelOf(experiment),
    lessonTitle: experiment?.lesson_title ?? "Lesson plan unset",
  };
}

function trailingLabelOf(activeTab: TabSpec | undefined, previewLabel: string | undefined) {
  return activeTab && activeTab.slug !== "" ? activeTab.label : previewLabel;
}

/** What the experiment page's header and tab bar show, from the experiment and the current path. */
export function experimentShellModel(
  experiment: ExperimentDetail | undefined,
  experimentId: string,
  pathname: string,
): ExperimentShellModel {
  const base = `/research/experiments/${experimentId}`;
  const stage = lifecycleIndex(experiment);
  const isEnded = stage === STAGE_ENDED;
  const running = stage === STAGE_RUNNING;

  // Most-specific tab wins, so Overview doesn't light up on every sub-route. A preview
  // sub-route (`/lesson-plan`, `/c0`) activates no tab and names itself in the breadcrumb.
  const tabs = tabsFor(isEnded);
  const activeSlug = activeTabSlug(tabs, base, pathname);
  const activeTab = activeSlug !== null ? tabs.find((tab) => tab.slug === activeSlug) : undefined;
  const previewLabel = activeSlug === null ? previewRouteLabel(base, pathname) : undefined;

  return {
    ...experimentFacts(experiment, experimentId),
    base,
    isEnded,
    running,
    showRunLink: !isEnded,
    runHref: running ? `${base}/live` : `${base}/run`,
    runLabel: running ? "Watch live →" : "Run test →",
    tabs: shellTabs(tabs, base, activeSlug),
    showEndStudyControl: activeSlug !== null && END_STUDY_ALLOWED_SLUGS.has(activeSlug),
    trailingLabel: trailingLabelOf(activeTab, previewLabel),
  };
}
