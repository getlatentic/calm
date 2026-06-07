"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { useExperiment } from "../hooks/useExperiments";
import { useExperimentStatistics } from "../hooks/useExperimentResults";
import type {
  ExperimentReadiness,
  ExperimentStatistics,
  SourceAuditDescriptives,
  TeacherValidationCounts,
} from "../lib/experiments";

type ExperimentOverviewPageProps = {
  experimentId: string;
};

/**
 * `baseline_version_label` arrives as ``LPV-<uuid> · approved <date>`` — the
 * UUID prefix leaks an internal id and the prose tail is too long for a stat
 * tile value. Return just the date; the surrounding label says "Baseline plan"
 * and the sublabel says "Approved version", so we don't need "approved" in the
 * stat value itself.
 */
function friendlyBaselineLabel(label: string | null | undefined): string {
  if (!label) return "Not selected";
  const idx = label.indexOf(" · ");
  if (idx > 0 && /^lpv-/i.test(label)) {
    return label.slice(idx + 3).replace(/^approved\s+/i, "");
  }
  return label;
}

const Stat = ({
  label,
  value,
  sub,
}: {
  label: string;
  value: string | number;
  sub: string;
}) => (
  <Card padding="md" className="min-w-0 space-y-1">
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
      {label}
    </p>
    <p
      className="truncate text-2xl font-semibold text-[color:var(--ink)]"
      title={typeof value === "string" ? value : undefined}
    >
      {value}
    </p>
    <p className="truncate text-xs text-[color:var(--muted)]" title={sub}>
      {sub}
    </p>
  </Card>
);

/**
 * Translate the per-flag readiness signal into a human list of what's missing for
 * a hypothesis to run. "blocked" alone tells the researcher nothing actionable.
 */
function unmetPreconditions(
  readiness: ExperimentReadiness | undefined,
  hypothesis: "h1" | "h2",
): string[] {
  if (!readiness) return [];
  const missing: string[] = [];
  if (!readiness.lesson_approved) missing.push("lesson plan not approved");
  if (!readiness.baseline_selected) missing.push("baseline version not chosen");
  if (hypothesis === "h2") {
    if (!readiness.base_pack_ready) missing.push("base pack not generated");
    if (readiness.base_pack_approved === false) missing.push("base pack not approved by teacher");
    if (!readiness.learner_evidence_ready) missing.push("learner evidence not collected");
  }
  return missing;
}

type StreamStatus = "ready" | "blocked" | "in_progress" | "complete";

const STATUS_STYLE: Record<StreamStatus, string> = {
  ready: "border-(--accent-soft) bg-(--accent-soft)/40 text-(--accent-deep)",
  blocked: "border-(--line) text-(--muted)",
  in_progress: "border-(--accent) text-(--accent-deep)",
  complete: "border-emerald-500/40 bg-emerald-50 text-emerald-800",
};

/**
 * One of the four evaluation streams the protocol defines. Each card states
 * what the stream *measures* (so the researcher learns the framework), its
 * current status (ready / blocked / in_progress / complete), and a click
 * through to where the actual work happens.
 */
function StreamCard({
  letter,
  title,
  measures,
  href,
  status,
  statusText,
}: {
  letter: string;
  title: string;
  measures: string;
  href: string;
  status: StreamStatus;
  statusText: string;
}) {
  return (
    <Link
      href={href}
      className={`flex min-w-0 flex-col gap-2 border px-4 py-3 transition hover:bg-(--sunken) ${STATUS_STYLE[status]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.16em]">{letter}</span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em]">{status === "blocked" ? "Not ready" : status === "ready" ? "Ready" : status === "in_progress" ? "In progress" : "Complete"}</span>
      </div>
      <p className="text-sm font-semibold text-(--ink)">{title}</p>
      <p className="text-xs leading-relaxed text-(--muted)">{measures}</p>
      <p className="mt-auto text-xs font-semibold text-(--accent-deep)">{statusText} →</p>
    </Link>
  );
}

function evidenceRate(collected: number, total: number): string {
  if (total === 0) return "0 / 0";
  const pct = Math.round((collected / total) * 100);
  return `${collected} / ${total} (${pct}%)`;
}

function teacherValidationStatus(
  counts: TeacherValidationCounts | undefined,
): { status: StreamStatus; text: string } {
  if (!counts || !counts.available) {
    return { status: "blocked", text: "Awaiting C3 packs for teacher review" };
  }
  const total = counts.approved + counts.regenerate + counts.rejected;
  if (total === 0) return { status: "ready", text: "Ready · 0 decisions yet" };
  return {
    status: "in_progress",
    text: `${counts.approved} approved · ${counts.regenerate} regen · ${counts.rejected} rejected`,
  };
}

function sourceAuditStatus(
  audit: SourceAuditDescriptives | undefined,
): { status: StreamStatus; text: string } {
  if (!audit || audit.n_items === 0) {
    return { status: "blocked", text: "Awaiting C2/C3 packs to sample from" };
  }
  if (audit.n_ratings === 0) {
    return { status: "ready", text: `${audit.n_items} items queued · 0 ratings` };
  }
  return {
    status: "in_progress",
    text: `${audit.n_ratings} ratings on ${audit.n_items} items`,
  };
}

function SkeletonShell() {
  return (
    <main className="flex w-full flex-col gap-6 py-4">
      <div className="grid gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Card key={index} padding="md" className="space-y-2">
            <div className="h-3 w-20 animate-pulse bg-(--sunken)" />
            <div className="h-5 w-24 animate-pulse bg-(--sunken)" />
          </Card>
        ))}
      </div>
      <Card padding="lg" className="space-y-3">
        <div className="h-3 w-32 animate-pulse bg-(--sunken)" />
        <div className="h-4 w-2/3 animate-pulse bg-(--sunken)" />
      </Card>
    </main>
  );
}

/** Renders the neutral experiment container overview before H1/H2 branching. */
export function ExperimentOverviewPage({ experimentId }: ExperimentOverviewPageProps) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data ?? null;
  // Statistics is independent of detail — it carries the C4 + source-audit
  // descriptives the Overview surfaces. May 404 / be empty for an unstarted
  // experiment; the helper guards against `undefined`.
  const statsQuery = useExperimentStatistics(experiment?.experiment_id ?? null);
  const stats: ExperimentStatistics | undefined = statsQuery.data ?? undefined;

  if (experimentQuery.isLoading) {
    return <SkeletonShell />;
  }

  if (experimentQuery.isError || !experiment) {
    return (
      <main className="w-full py-8">
        <Card padding="lg">
          <h1 className="text-2xl font-semibold text-[color:var(--ink)]">Experiment not found</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            We could not load the requested experiment baseline.
          </p>
          <Link
            className="mt-4 inline-flex text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
            href="/research/investigations"
          >
            Back to studies
          </Link>
        </Card>
      </main>
    );
  }

  const base = `/research/experiments/${experiment.experiment_id}`;
  const h1Missing = unmetPreconditions(experiment.readiness, "h1");
  const h2Missing = unmetPreconditions(experiment.readiness, "h2");
  const c4 = teacherValidationStatus(stats?.teacher_validation);
  const audit = sourceAuditStatus(stats?.source_audit);

  return (
    <main className="flex w-full min-w-0 flex-col gap-6 py-2">
      <div className="grid gap-3 md:grid-cols-4">
        <Stat
          label="Class roster"
          value={experiment.learner_count}
          sub={`${experiment.learner_count} student${experiment.learner_count === 1 ? "" : "s"} enrolled`}
        />
        <Stat
          label="Diagnostic evidence"
          value={evidenceRate(experiment.diagnostic_count, experiment.learner_count)}
          sub="Exit-ticket submissions collected"
        />
        <Stat
          label="Focal cases (H2)"
          value={experiment.focal_learner_count}
          sub={`${experiment.focal_learner_count} learner${experiment.focal_learner_count === 1 ? "" : "s"} sampled for personalisation rating`}
        />
        <Stat
          label="Baseline plan"
          value={friendlyBaselineLabel(experiment.baseline_version_label)}
          sub="Approved version · anchor for this experiment"
        />
      </div>

      <section className="space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
            Four evaluation streams
          </p>
          <p className="max-w-3xl text-sm leading-relaxed text-[color:var(--muted)]">
            H1 and H2 are the two main hypotheses; C4 (teacher governance) and source-grounding
            audit are separate evidence streams that sit alongside them. Click any card to open
            its workspace.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <StreamCard
            letter="H1"
            title="Curriculum alignment"
            measures="Compares C0–C3 conditions on the same lesson. Tests whether the lesson-plan-driven generation aligns with the teacher's plan."
            href={`${base}/h1`}
            status={experiment.h1_summary.ready ? "ready" : "blocked"}
            statusText={
              experiment.h1_summary.ready
                ? "Open H1 setup"
                : h1Missing.length > 0
                  ? `Missing: ${h1Missing.join(", ")}`
                  : "Not ready"
            }
          />
          <StreamCard
            letter="H2"
            title="Personalisation"
            measures="Compares the approved base pack (P0) against a personalised pack (P1) for one focal learner. Tests whether personalisation helps without losing the objective."
            href={`${base}/h2`}
            status={experiment.h2_summary.ready ? "ready" : "blocked"}
            statusText={
              experiment.h2_summary.ready
                ? "Open H2 setup"
                : h2Missing.length > 0
                  ? `Missing: ${h2Missing.join(", ")}`
                  : "Not ready"
            }
          />
          <StreamCard
            letter="C4"
            title="Teacher governance"
            measures="Captures the classroom teacher's accept / regenerate / reject decision on each generated study pack. Process evidence, not part of the H1 main comparison."
            href={`${base}/results`}
            status={c4.status}
            statusText={c4.text}
          />
          <StreamCard
            letter="Audit"
            title="Source grounding"
            measures="Sampled excerpts from C2 / C3 packs scored against their cited textbook source. Separate audit evidence, not part of the H1 main comparison."
            href={`${base}/results`}
            status={audit.status}
            statusText={audit.text}
          />
        </div>
      </section>
    </main>
  );
}
