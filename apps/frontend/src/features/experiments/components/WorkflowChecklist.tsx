"use client";

import Link from "next/link";

import type { WorkflowItem, WorkflowPhase, WorkflowStatusKind } from "../services/workflow";

const STATUS_ICON: Record<WorkflowStatusKind, string> = {
  done: "✓",
  in_progress: "⋯",
  ready: "○",
  pending: "☐",
  failed: "✗",
  not_applicable: "—",
};

const STATUS_TONE: Record<WorkflowStatusKind, string> = {
  done: "text-emerald-700",
  in_progress: "text-(--accent-deep)",
  ready: "text-(--accent-deep)",
  pending: "text-(--muted)",
  failed: "text-rose-700",
  not_applicable: "text-(--muted)",
};

function formatRelativeTime(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return undefined;
  const deltaSec = Math.floor((Date.now() - ts) / 1000);
  if (deltaSec < 60) return "just now";
  if (deltaSec < 3600) return `${Math.floor(deltaSec / 60)} min ago`;
  if (deltaSec < 86400) return `${Math.floor(deltaSec / 3600)} hr ago`;
  const days = Math.floor(deltaSec / 86400);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(ts).toLocaleDateString();
}

function Row({ item, base }: { item: WorkflowItem; base: string }) {
  const detailBits = [item.count, formatRelativeTime(item.timestamp), item.reason].filter(Boolean);
  const detail = detailBits.length ? detailBits.join(" · ") : null;
  const content = (
    <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
      <span className="flex min-w-0 items-baseline gap-2">
        <span
          className={`shrink-0 font-mono text-sm ${STATUS_TONE[item.status]}`}
          aria-hidden
        >
          {STATUS_ICON[item.status]}
        </span>
        <span className="text-sm leading-relaxed text-(--ink)">{item.label}</span>
      </span>
      {detail ? (
        <span className="shrink-0 text-xs text-(--muted)" title={detail}>
          {detail}
        </span>
      ) : null}
    </span>
  );
  if (item.href) {
    return (
      <Link
        href={base + item.href}
        className="flex items-baseline gap-3 border-b border-(--line) py-2 px-2 transition hover:bg-(--sunken)"
      >
        {content}
      </Link>
    );
  }
  return (
    <div className="flex items-baseline gap-3 border-b border-(--line) py-2 px-2">{content}</div>
  );
}

/**
 * Render the 18-row experiment workflow checklist, grouped by phase. Pure
 * presentational — all status derivation lives in
 * `services/workflow.buildExperimentWorkflow`.
 */
export function WorkflowChecklist({
  phases,
  base,
}: {
  phases: WorkflowPhase[];
  base: string;
}) {
  const totalItems = phases.reduce((sum, phase) => sum + phase.items.length, 0);
  const doneItems = phases
    .flatMap((phase) => phase.items)
    .filter((item) => item.status === "done").length;
  return (
    <section
      className="rounded-none border border-(--line) bg-white"
      aria-label="Experiment workflow"
    >
      <header className="flex items-baseline justify-between gap-3 border-b border-(--line) px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Workflow
          </p>
          <p className="text-sm text-(--muted)">
            Eighteen steps grouped by phase — clickable rows drill into the relevant tab.
          </p>
        </div>
        <p className="shrink-0 text-sm font-semibold text-(--ink)">
          <span className="text-emerald-700">{doneItems}</span>
          <span className="text-(--muted)"> / {totalItems} done</span>
        </p>
      </header>
      <div className="divide-y divide-(--line)">
        {phases.map((phase) => (
          <div key={phase.id}>
            <p className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">
              {phase.title}
            </p>
            <div className="px-2 pb-2">
              {phase.items.map((item) => (
                <Row key={item.id} item={item} base={base} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
