import { parseApiMoment } from "@/shared/utils/relativeTime";

import type {
  ExperimentDetail,
  ExperimentReadiness,
  ExperimentStatistics,
  SourceAuditDescriptives,
} from "../lib/experiments";

/**
 * `baseline_version_label` arrives as `LPV-<uuid> · approved <date>`. Pull the
 * two halves apart so the setup signals can show them as separate facts: the
 * version id (truncated) for identification, and the approval date for recency.
 */
function splitBaselineLabel(label: null | string | undefined): null | { approved: string; versionId: string } {
  if (!label) {
    return null;
  }
  const idx = label.indexOf(" · ");
  if (idx > 0 && /^lpv-/i.test(label)) {
    const id = label.slice(0, idx);
    const tail = label.slice(idx + 3).replace(/^approved\s+/i, "");
    const truncated = id.length > 18 ? `${id.slice(0, 10)}…${id.slice(-6)}` : id;
    return { versionId: truncated, approved: `baseline approved ${tail}` };
  }
  return { versionId: label, approved: "baseline" };
}

export function lastActivityIso(experiment: ExperimentDetail): string | undefined {
  const candidates = (experiment.executions ?? [])
    .flatMap((execution) => [execution.updated_at, execution.created_at])
    .filter((value): value is string => Boolean(value));
  if (candidates.length === 0) {
    return undefined;
  }
  return candidates.reduce(
    (latest, value) => (parseApiMoment(value) >= parseApiMoment(latest) ? value : latest),
    candidates[0],
  );
}

type Baseline = NonNullable<ReturnType<typeof splitBaselineLabel>>;

function approvedValue(baseline: Baseline | null, approvedBy: null | string | undefined): string {
  if (!baseline?.approved) {
    return "baseline not selected";
  }
  return approvedBy ? `${baseline.approved} · by ${approvedBy}` : baseline.approved;
}

/** Class size, baseline plan version id and baseline approval recency. */
export function setupSignals(experiment: ExperimentDetail) {
  const baseline = splitBaselineLabel(experiment.baseline_version_label);
  return [
    {
      key: "learners",
      value: `${experiment.learner_count} learner${experiment.learner_count === 1 ? "" : "s"}`,
    },
    {
      key: "version",
      value: baseline?.versionId ?? "no baseline",
      title: experiment.baseline_version_label ?? undefined,
    },
    {
      key: "approved",
      value: approvedValue(baseline, experiment.baseline_approved_by),
      title: experiment.baseline_approved_by ?? undefined,
    },
  ];
}

/** Translate readiness signal into the unmet preconditions for a hypothesis. */
function unmetPreconditions(readiness: ExperimentReadiness | undefined, hypothesis: "h1" | "h2"): string[] {
  if (!readiness) {
    return [];
  }
  const missing: string[] = [];
  if (!readiness.lesson_approved) {
    missing.push("lesson plan not approved");
  }
  if (hypothesis === "h1" && !readiness.lesson_note_approved) {
    missing.push("lesson note not approved");
  }
  if (!readiness.baseline_selected) {
    missing.push("baseline version not chosen");
  }
  if (hypothesis === "h2") {
    if (!readiness.h2_base_approved) {
      missing.push("first-draw C3 pack not ready");
    }
    if (!readiness.learner_evidence_ready) {
      missing.push("learner evidence not collected");
    }
  }
  return missing;
}

export type StreamStatus = "blocked" | "complete" | "in_progress" | "ready";

export type Stream = {
  detail: string;
  href: string;
  letter: string;
  measures: string;
  status: StreamStatus;
  title: string;
};

type StatusDetail = { detail: string; status: StreamStatus };

/**
 * C4 is the classroom teacher's gate only: they review and edit the C3 base pack (each edit
 * logged) and approve it. Approval is the C4-ready signal. The researcher observes.
 */
function teacherStreamStatus(c3Available: boolean, basePackApproved: boolean): StatusDetail {
  if (!c3Available) {
    return { status: "blocked", detail: "Awaiting C3 packs for teacher review" };
  }
  if (basePackApproved) {
    return { status: "complete", detail: "Approved by the teacher" };
  }
  return { status: "ready", detail: "C3 pack ready — awaiting the teacher's review" };
}

function auditStreamStatus(audit: SourceAuditDescriptives | undefined, packsMade: boolean): StatusDetail {
  if (!audit || audit.n_items === 0) {
    return packsMade
      ? { status: "blocked", detail: "C2/C3 packs made · no excerpts sampled yet" }
      : { status: "blocked", detail: "Awaiting C2/C3 packs to sample from" };
  }
  if (audit.n_ratings === 0) {
    return { status: "ready", detail: `${audit.n_items} items queued · 0 ratings` };
  }
  return {
    status: "in_progress",
    detail: `${audit.n_ratings} ratings on ${audit.n_items} items`,
  };
}

function hypothesisStatus(ready: boolean, missing: string[], opens: string): StatusDetail {
  if (ready) {
    return { status: "ready", detail: opens };
  }
  return {
    status: "blocked",
    detail: missing.length > 0 ? `Missing: ${missing.join(", ")}` : "Not ready",
  };
}

function streamStatuses(experiment: ExperimentDetail, stats: ExperimentStatistics | undefined) {
  const h1Succeeded =
    experiment.h1_summary.execution_count > 0 && experiment.h1_summary.latest_execution_status === "succeeded";
  const { readiness } = experiment;
  return {
    teacher: teacherStreamStatus(h1Succeeded, Boolean(readiness.base_pack_approved)),
    audit: auditStreamStatus(stats?.source_audit, experiment.h1_summary.latest_execution_status === "succeeded"),
    h1: hypothesisStatus(experiment.h1_summary.ready, unmetPreconditions(readiness, "h1"), "Open H1 setup"),
    h2: hypothesisStatus(experiment.h2_summary.ready, unmetPreconditions(readiness, "h2"), "Open H2 setup"),
  };
}

/** The four evaluation streams the protocol defines, with where each stands. */
export function evaluationStreams(
  experiment: ExperimentDetail,
  stats: ExperimentStatistics | undefined,
  base: string,
): Stream[] {
  const { teacher, audit, h1, h2 } = streamStatuses(experiment, stats);
  return [
    {
      letter: "H1",
      title: "Curriculum alignment",
      measures: "C0–C3 packs on the same lesson, rated for lesson-plan alignment.",
      href: `${base}/h1`,
      ...h1,
    },
    {
      letter: "H2",
      title: "Personalisation",
      measures: "P0 base pack vs P1 personalised pack, per focal learner.",
      href: `${base}/h2`,
      ...h2,
    },
    {
      letter: "C4",
      title: "Teacher governance",
      measures: "Teacher approves / regenerates / rejects each generated pack. Process evidence.",
      href: `${base}/results`,
      ...teacher,
    },
    {
      letter: "Audit",
      title: "Source grounding",
      measures: "Excerpts from C2/C3 packs scored against their cited textbook source.",
      href: `${base}/results`,
      ...audit,
    },
  ];
}
