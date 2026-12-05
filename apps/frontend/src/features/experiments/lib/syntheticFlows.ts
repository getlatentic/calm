import type { SyntheticProgressEvent } from "./experiments";

const FLOW_LABELS: Record<string, string> = {
  loop: "Full loop",
  generation: "Study-pack generation",
  teacher_review: "Teacher review",
  students: "Synthetic students",
  ratings: "Expert ratings",
};

/** Which flow to feature when several have events: the orchestrated loop, then the most downstream stage. */
const FLOW_ORDER = ["loop", "ratings", "teacher_review", "students", "generation"] as const;

type FlowEvents = Readonly<Record<(typeof FLOW_ORDER)[number], null | SyntheticProgressEvent>>;

export type FlowTone = "active" | "done" | "error";

export type FlowSummary = { key: string; label: string; status: string };

export type RunStatusView =
  | {
      featured: FlowSummary;
      kind: "flows";
      message: null | string;
      others: FlowSummary[];
      percent: number;
      tone: FlowTone;
    }
  | { kind: "noRun" };

function percentOf(event: SyntheticProgressEvent): number {
  const total = event.total ?? 0;
  if (total > 0) {
    return Math.min(100, Math.round(((event.done ?? 0) / total) * 100));
  }
  return event.type === "done" ? 100 : 8;
}

function statusWord(event: SyntheticProgressEvent): string {
  if (event.type === "error") {
    return "failed";
  }
  if (event.type === "done") {
    return "done";
  }
  const total = event.total ?? 0;
  return total > 0 ? `${event.done ?? 0}/${total}` : "running…";
}

function toneOf(event: SyntheticProgressEvent): FlowTone {
  if (event.type === "error") {
    return "error";
  }
  return event.type === "done" ? "done" : "active";
}

const summarise = (key: string, event: SyntheticProgressEvent): FlowSummary => ({
  key,
  label: FLOW_LABELS[key] ?? key,
  status: statusWord(event),
});

/** The running flow (else the latest) up front, the other flows as chips. */
export function resolveRunStatus(progress: FlowEvents): RunStatusView {
  const present = FLOW_ORDER.flatMap((key) => {
    const event = progress[key];
    return event ? [{ key, event }] : [];
  });
  if (present.length === 0) {
    return { kind: "noRun" };
  }

  const running = present.find(({ event }) => event.type === "progress" || event.type === "start");
  const featured = running ?? present[present.length - 1];
  return {
    kind: "flows",
    featured: summarise(featured.key, featured.event),
    others: present.filter(({ key }) => key !== featured.key).map(({ key, event }) => summarise(key, event)),
    tone: toneOf(featured.event),
    percent: percentOf(featured.event),
    message: featured.event.message?.length ? featured.event.message : null,
  };
}
