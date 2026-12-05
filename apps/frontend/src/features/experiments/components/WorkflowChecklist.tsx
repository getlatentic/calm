import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Link } from "@/shared/router";

import type { WorkflowPhase, WorkflowStatusKind, WorkflowSummary } from "../lib/workflow";

import {
  type WorkflowPhaseView,
  workflowPhaseView,
  workflowProgress,
  type WorkflowRowView,
} from "../lib/workflowView";
import { Eyebrow, SmallNote } from "./ExperimentText";

const STATUS_ICON: Record<WorkflowStatusKind, string> = {
  done: "✓",
  in_progress: "◐",
  ready: "○",
  pending: "☐",
  failed: "✗",
  not_applicable: "—",
};

const STATUS_TONE: Record<WorkflowStatusKind, string> = {
  done: "text-emerald-700",
  in_progress: "text-primary",
  ready: "text-primary",
  pending: "text-muted-foreground",
  failed: "text-rose-700",
  not_applicable: "text-muted-foreground",
};

function StatusIcon({ status }: { status: WorkflowStatusKind }) {
  return (
    <span
      aria-hidden
      className={`shrink-0 font-mono text-base leading-none ${STATUS_TONE[status]}`}
    >
      {STATUS_ICON[status]}
    </span>
  );
}

function RowDetail({ detail }: { detail: string }) {
  return (
    <span className="shrink-0 text-xs text-muted-foreground" title={detail}>
      {detail}
    </span>
  );
}

// A done row's action is a *preview* of the produced artefact (lesson plan, generated
// pack, assessment), not a call to action, so it is drawn quietly.
const ACTION_STYLE = {
  preview:
    "shrink-0 rounded-none border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground transition group-hover:border-primary group-hover:text-primary",
  primary:
    "shrink-0 rounded-none border border-accent bg-accent/40 px-2.5 py-1 text-xs font-semibold text-primary transition group-hover:bg-primary group-hover:text-white",
} as const;

function RowAction({ variant, label }: { label: string; variant: WorkflowRowView["actionVariant"]; }) {
  return <span className={ACTION_STYLE[variant]}>{label} →</span>;
}

function RowContent({ row }: { row: WorkflowRowView }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 items-baseline gap-3">
        <StatusIcon status={row.status} />
        <span className="text-sm leading-relaxed text-foreground">{row.label}</span>
      </span>
      {row.detail && <RowDetail detail={row.detail} />}
      {row.linkHref && <RowAction label={row.actionLabel} variant={row.actionVariant} />}
    </>
  );
}

function RowShell({ row }: { row: WorkflowRowView }) {
  if (row.linkHref) {
    return (
      <Link
        className="group flex items-baseline gap-3 py-2.5 px-4 transition hover:bg-muted"
        href={row.linkHref}
      >
        <RowContent row={row} />
      </Link>
    );
  }
  return (
    <div className="flex items-baseline gap-3 py-2.5 px-4">
      <RowContent row={row} />
    </div>
  );
}

function Row({ row }: { row: WorkflowRowView }) {
  return (
    <li className="border-b border-border last:border-b-0">
      <RowShell row={row} />
    </li>
  );
}

function PhaseTitle({ phase }: { phase: WorkflowPhaseView }) {
  return (
    <span className="flex min-w-0 items-baseline gap-3">
      <span
        aria-hidden
        className="font-mono text-xs text-muted-foreground transition-transform group-data-open:rotate-90"
      >
        ▸
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {phase.title}
        </span>
        {phase.description && (
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            {phase.description}
          </span>
        )}
      </span>
    </span>
  );
}

function PhaseCount({ phase }: { phase: WorkflowPhaseView }) {
  return (
    <span className="shrink-0 text-sm font-semibold tabular-nums">
      <span className={phase.countClass}>{phase.done}</span>
      <span className="text-muted-foreground"> / {phase.total}</span>
    </span>
  );
}

function PhaseAccordion({ phase }: { phase: WorkflowPhaseView }) {
  return (
    <li className="border-b border-border last:border-b-0">
      <Collapsible className="group" defaultOpen={phase.startsOpen}>
        <CollapsibleTrigger className="flex w-full cursor-pointer items-baseline justify-between gap-3 bg-muted/50 px-4 py-3 text-left hover:bg-muted">
          <PhaseTitle phase={phase} />
          <PhaseCount phase={phase} />
        </CollapsibleTrigger>
        <CollapsibleContent className="bg-white">
          <ul>
            {phase.rows.map((row) => (
              <Row key={row.id} row={row} />
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function WorkflowHeader({
  done,
  total,
  percent,
}: {
  done: number;
  percent: number;
  total: number;
}) {
  return (
    <header className="space-y-3 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <Eyebrow>Workflow</Eyebrow>
          <SmallNote>Eighteen steps grouped by phase — rows drill into the relevant tab.</SmallNote>
        </div>
        <p className="shrink-0 text-sm font-semibold tabular-nums">
          <span className="text-emerald-700">{done}</span>
          <span className="text-muted-foreground"> / {total} done</span>
        </p>
      </div>
      <div
        aria-label={`${done} of ${total} steps done`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percent}
        className="h-1.5 w-full bg-muted"
        role="progressbar"
      >
        <div className="h-full bg-primary transition-all" style={{ width: `${percent}%` }} />
      </div>
    </header>
  );
}

/**
 * Render the 18-row experiment workflow as a default-open-on-incomplete
 * accordion (collapsed phases that are fully done). A progress bar at the
 * top gives the visual rollup of the rollup; each phase header carries its
 * conceptual description so the researcher doesn't need a separate "what
 * does H1 mean" band on the page.
 */
export function WorkflowChecklist({
  phases,
  summary,
  base,
}: {
  base: string;
  phases: WorkflowPhase[];
  /** Pre-computed by the backend. Local fallback if the snapshot is still loading. */
  summary?: WorkflowSummary;
}) {
  const progress = workflowProgress(phases, summary);
  return (
    <section
      aria-label="Experiment workflow"
      className="rounded-none border border-border bg-white"
    >
      <WorkflowHeader done={progress.done} percent={progress.percent} total={progress.total} />
      <ul>
        {phases.map((phase) => (
          <PhaseAccordion key={phase.id} phase={workflowPhaseView(phase, base)} />
        ))}
      </ul>
    </section>
  );
}
