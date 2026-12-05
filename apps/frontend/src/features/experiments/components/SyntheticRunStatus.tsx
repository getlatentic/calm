import type { ReactNode } from "react";

import { SyntheticProgressState } from "../hooks/useSyntheticProgress";
import { assertNever } from "../lib/assertNever";
import { type FlowSummary, type FlowTone, resolveRunStatus } from "../lib/syntheticFlows";

const BAR_COLOR: Record<FlowTone, string> = {
  error: "bg-destructive",
  done: "bg-success",
  active: "bg-primary",
};
const DOT_COLOR: Record<FlowTone, string> = {
  error: "bg-destructive",
  done: "bg-success",
  active: "bg-primary animate-pulse",
};

function NoRunYet() {
  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/40 px-3 py-3 text-[11px] text-muted-foreground">
      No synthetic run yet. Start at step 2 (Generate study packs), or click{" "}
      <span className="font-semibold">Run full synthetic loop</span>. Live progress shows here.
    </div>
  );
}

function StatusPanel({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl border border-border bg-muted/50 px-3 py-3">{children}</div>
  );
}

function FeaturedFlow({ flow, dotColor }: { dotColor: string; flow: FlowSummary; }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-none ${dotColor}`} />
      <span className="text-xs font-semibold text-foreground">{flow.label}</span>
      <span className="text-[11px] text-muted-foreground">{flow.status}</span>
    </div>
  );
}

function OtherFlows({ flows }: { flows: FlowSummary[] }) {
  return (
    <ul className="flex gap-1">
      {flows.map((flow) => (
        <li
          key={flow.key}
          className="rounded-none bg-border/60 px-2 py-0.5 text-[10px] text-muted-foreground"
        >
          {flow.label}: {flow.status}
        </li>
      ))}
    </ul>
  );
}

function FlowHeader({ children }: { children: ReactNode }) {
  return <header className="flex items-center justify-between">{children}</header>;
}

function ProgressBar({ percent, color }: { color: string; percent: number; }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-none bg-border">
      <div
        className={`h-full rounded-none transition-all ${color}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

const MESSAGE_COLOR: Record<FlowTone, string> = {
  error: "text-destructive",
  done: "text-muted-foreground",
  active: "text-muted-foreground",
};

function FlowMessage({ tone, children }: { children: ReactNode; tone: FlowTone; }) {
  return (
    <p className={`text-[11px] ${MESSAGE_COLOR[tone]}`}>
      {children}
    </p>
  );
}

/**
 * One prominent, always-present status block for the synthetic harness. Features the
 * currently-running flow (or the latest one) with a progress bar + live message, and
 * shows compact chips for the other flows so the whole run's progress is visible at a
 * glance — driven by the per-flow WebSocket events.
 */
export function SyntheticRunStatus({ progress }: { progress: SyntheticProgressState }) {
  const view = resolveRunStatus(progress);

  switch (view.kind) {
    case "flows":
      return (
        <StatusPanel>
          <FlowHeader>
            <FeaturedFlow dotColor={DOT_COLOR[view.tone]} flow={view.featured} />
            <OtherFlows flows={view.others} />
          </FlowHeader>
          <ProgressBar color={BAR_COLOR[view.tone]} percent={view.percent} />
          {view.message && <FlowMessage tone={view.tone}>{view.message}</FlowMessage>}
        </StatusPanel>
      );
    case "noRun":
      return <NoRunYet />;
    default:
      return assertNever(view);
  }
}
