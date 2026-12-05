import type { ReactNode } from "react";

import { Checkbox } from "@/shared/components/ui/checkbox";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { WorkflowSnapshot } from "../../lib/workflow";
import type { Stream, StreamStatus } from "../experimentOverview";

import { useSetExperimentSandbox } from "../../hooks/useExperiments";
import { type NextActionView, resolveNextAction } from "../nextActionView";
import { Panel } from "./Panel";
import { MutedText, TextLink } from "./Text";

const STREAM_STYLE: Record<StreamStatus, string> = {
  ready: "border-accent bg-accent/40",
  blocked: "border-border",
  in_progress: "border-primary bg-accent/30",
  complete: "border-emerald-500/40 bg-emerald-50",
};

const STREAM_STATUS_LABEL: Record<StreamStatus, string> = {
  ready: "Ready",
  blocked: "Not ready",
  in_progress: "In progress",
  complete: "Complete",
};

/** The page around an experiment's overview. */
export function OverviewLayout({ children }: { children: ReactNode }) {
  return <main className="flex w-full min-w-0 flex-col gap-3 py-4">{children}</main>;
}

/** The sections under the workflow: where the data came from, and the experiment's settings. */
export function DetailSections({ children }: { children: ReactNode }) {
  return <div className="mt-6 space-y-8">{children}</div>;
}

type Signal = { key: string; title?: string; value: string; };

/** The signals, each marked with whether a dot follows it: every one but the last. */
function withSeparators(signals: Signal[]) {
  const lastIndex = signals.length - 1;
  return signals.map((signal, index) => ({ ...signal, hasSeparator: index < lastIndex }));
}

/** Who, which baseline and when approved, with when the experiment last did something. */
export function SetupSignals({
  signals,
  lastActivity,
}: {
  lastActivity: string | undefined;
  signals: Signal[];
}) {
  const separated = withSeparators(signals);
  const activityLabel = lastActivity ? `Last activity ${lastActivity}` : "No activity yet";
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-2 text-xs text-muted-foreground">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
        {separated.map((signal) => (
          <span key={signal.key} className="text-foreground" title={signal.title}>
            {signal.value}
            {signal.hasSeparator && <span className="ml-4 text-muted-foreground">·</span>}
          </span>
        ))}
      </div>
      <span>{activityLabel}</span>
    </div>
  );
}

function StreamCard({ stream }: { stream: Stream }) {
  return (
    <Link
      className={`flex min-w-0 flex-col gap-2 border px-3 py-2 transition hover:bg-muted ${STREAM_STYLE[stream.status]}`}
      href={stream.href}
    >
      <header className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-[0.16em] text-primary">{stream.letter}</span>
        <span className="font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {STREAM_STATUS_LABEL[stream.status]}
        </span>
      </header>
      <p className="text-sm font-semibold text-foreground">{stream.title}</p>
      <p className="text-[11px] leading-relaxed text-muted-foreground">{stream.measures}</p>
      <p className="mt-auto text-xs font-medium text-primary">{stream.detail} →</p>
    </Link>
  );
}

/** The four evaluation streams the protocol defines, shown before the per-step workflow. */
export function StreamGrid({ streams }: { streams: Stream[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {streams.map((stream) => (
        <li key={stream.letter} className="grid min-w-0">
          <StreamCard stream={stream} />
        </li>
      ))}
    </ul>
  );
}

type NextStepProps = { base: string; next: Extract<NextActionView, { kind: "pending" }>["next"]; };

/** The suggested next action with a link to it, or a line saying there is none. */
function NextStep({ next, base }: NextStepProps) {
  if (!next) return <MutedText>No clear next action.</MutedText>;
  const href = next.href ? base + next.href : null;
  return (
    <p className="text-sm text-foreground">
      <span className="font-semibold text-primary">Next:</span> {next.label}
      {href && (
        <TextLink className="ml-2" href={href}>
          open →
        </TextLink>
      )}
    </p>
  );
}

function AttentionNote({ count }: { count: number }) {
  if (count === 0) return null;
  const plural = count === 1 ? "" : "s";
  return (
    <p className="text-sm font-semibold text-rose-700">
      ⚠ {count} item{plural} need attention
    </p>
  );
}

/**
 * The single suggested next action, plus a count of items needing attention. Both come straight
 * from the `/workflow` snapshot.
 */
export function NextActionBanner({
  base,
  snapshot,
}: {
  base: string;
  snapshot: undefined | WorkflowSnapshot;
}) {
  const view = resolveNextAction(snapshot);
  switch (view.kind) {
    case "allClear":
      return (
        <Panel className="flex flex-wrap items-baseline gap-2">
          <p className="text-sm font-semibold text-emerald-700">
            ✓ Every workflow step is in progress or complete.
          </p>
        </Panel>
      );
    case "hidden":
      return null;
    case "pending":
      return (
        <Panel className="flex flex-wrap items-baseline justify-between gap-3">
          <NextStep base={base} next={view.next} />
          <AttentionNote count={view.attentionCount} />
        </Panel>
      );
    default:
      return assertNever(view);
  }
}

/** Researcher toggle: mark the experiment as a throwaway sandbox. */
export function SandboxToggle({
  experimentId,
  isSandbox,
}: {
  experimentId: string;
  isSandbox: boolean;
}) {
  const mutation = useSetExperimentSandbox(experimentId);
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      <Checkbox
        checked={isSandbox}
        className="mt-0.5"
        disabled={mutation.isPending}
        onCheckedChange={(checked) => mutation.mutate(checked)}
      />
      <span>
        <span className="font-semibold text-foreground">Sandbox (test) experiment</span>
        <span className="block text-xs text-muted-foreground">
          A throwaway run — excluded from the investigation tally and real reporting, and badged
          “Sandbox”. Use for dev/demo experiments that must never count.
        </span>
      </span>
    </label>
  );
}

/** What the overview shows while the experiment loads. */
export function OverviewSkeleton() {
  return (
    <main className="flex w-full flex-col gap-3 py-2">
      {[0, 1].map((index) => (
        <Panel key={index}>
          <div className="h-4 w-2/3 animate-pulse bg-muted" />
        </Panel>
      ))}
      <Panel className="space-y-3">
        <div className="h-3 w-32 animate-pulse bg-muted" />
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-4 w-full animate-pulse bg-muted/60" />
        ))}
      </Panel>
    </main>
  );
}

/** What the overview shows when the experiment could not be loaded. */
export function ExperimentNotFound() {
  return (
    <main className="w-full py-8">
      <Panel>
        <h1 className="text-2xl font-semibold text-foreground">Experiment not found</h1>
        <MutedText className="mt-2">We could not load the requested experiment baseline.</MutedText>
        <TextLink className="mt-4 inline-flex" href="/research">
          Back to studies
        </TextLink>
      </Panel>
    </main>
  );
}
