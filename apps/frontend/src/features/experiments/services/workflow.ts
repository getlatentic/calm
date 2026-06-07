/**
 * Pure derivation of the 18-row experiment workflow checklist.
 *
 * The lifecycle stepper in the shell (Created → Generating → Generated →
 * Evaluated → Ended) is too coarse for the researcher's day-to-day "what's
 * next?" question — there are eighteen real workflow steps grouped into seven
 * phases. This service walks the `ExperimentDetail` + `ExperimentStatistics`
 * payloads and returns one `WorkflowItem` per step, complete with status,
 * count, timestamp, and a click-through href.
 *
 * No React or fetch — composes into `WorkflowChecklist` and into the
 * `NextActionBanner` / `IssuesPanel` derivations.
 */

import type {
  ConditionCode,
  ExperimentDetail,
  ExperimentExecution,
  ExperimentStatistics,
  Hypothesis,
} from "../lib/experiments";

export type WorkflowStatusKind =
  /** Step completed. */
  | "done"
  /** Some work captured but more to go (e.g. 2 of 4 conditions). */
  | "in_progress"
  /** Step's preconditions met, work has not started. */
  | "ready"
  /** Step's preconditions not met or upstream still pending. */
  | "pending"
  /** Step ran but ended in failure / rejection. */
  | "failed"
  /** Step does not apply (e.g. H2 not in scope). */
  | "not_applicable";

export type WorkflowItem = {
  id: string;
  label: string;
  status: WorkflowStatusKind;
  /** Inline count detail, e.g. `"3 / 4 conditions"`. */
  count?: string;
  /** ISO timestamp of last activity for this row. */
  timestamp?: string;
  /** Drill-through target (relative to the experiment base path). */
  href?: string;
  /** Verb-specific action label for the button on the right
   *  (e.g. "Trigger run", "Review packs"). Defaults to "Open" when href is
   *  set but no action label is provided. */
  actionLabel?: string;
  /** When `status === "failed"` or `"pending"`, a one-line reason. */
  reason?: string;
};

export type WorkflowPhase = {
  id: string;
  title: string;
  /** Short conceptual hint shown next to the phase title in the accordion. */
  description?: string;
  items: WorkflowItem[];
};

const H1_CONDITIONS: ConditionCode[] = ["C0", "C1", "C2", "C3"];

/** Most recent ISO timestamp from a set, or undefined. */
function latestTimestamp(...candidates: (string | null | undefined)[]): string | undefined {
  const filtered = candidates.filter((value): value is string => Boolean(value));
  if (filtered.length === 0) return undefined;
  return filtered.sort().slice(-1)[0];
}

/** Find condition runs across all executions for a given hypothesis + code. */
function conditionRuns(
  executions: ExperimentExecution[] | undefined,
  hypothesis: Hypothesis,
  code: ConditionCode,
) {
  if (!executions) return [];
  return executions
    .filter((execution) => execution.hypothesis === hypothesis)
    .flatMap((execution) => execution.condition_runs ?? [])
    .filter((run) => run.condition_code === code);
}

function executionsForHypothesis(
  executions: ExperimentExecution[] | undefined,
  hypothesis: Hypothesis,
): ExperimentExecution[] {
  return (executions ?? []).filter((execution) => execution.hypothesis === hypothesis);
}

function conditionStatus(
  executions: ExperimentExecution[] | undefined,
  hypothesis: Hypothesis,
  code: ConditionCode,
): WorkflowItem {
  const runs = conditionRuns(executions, hypothesis, code);
  if (runs.length === 0) {
    return { id: `cond-${code}`, label: `${code} generated`, status: "pending" };
  }
  const succeeded = runs.find((r) => /succeed|complete|done/i.test(r.status));
  const failed = runs.find((r) => /fail|error|reject/i.test(r.status));
  const inFlight = runs.find((r) => /run|queue|pending|progress/i.test(r.status));
  if (succeeded) {
    return {
      id: `cond-${code}`,
      label: `${code} generated`,
      status: "done",
      count: runs.length > 1 ? `${runs.length} attempts` : undefined,
    };
  }
  if (failed) {
    return {
      id: `cond-${code}`,
      label: `${code} generated`,
      status: "failed",
      reason: failed.error_message ?? "Generation failed",
    };
  }
  if (inFlight) {
    return { id: `cond-${code}`, label: `${code} generated`, status: "in_progress" };
  }
  return { id: `cond-${code}`, label: `${code} generated`, status: "pending" };
}

/** Returns the H1 C3 validation row — flagged when attempts > 1. */
function c3ValidationStatus(executions: ExperimentExecution[] | undefined): WorkflowItem {
  const runs = conditionRuns(executions, "H1", "C3");
  const attempts = runs.length;
  if (attempts === 0) {
    return { id: "c3-validation", label: "C3 validation passed / retried", status: "pending" };
  }
  const passed = runs.find((r) => /succeed|complete|done/i.test(r.status));
  if (passed && attempts === 1) {
    return {
      id: "c3-validation",
      label: "C3 validation passed",
      status: "done",
      count: "passed first try",
    };
  }
  if (passed) {
    return {
      id: "c3-validation",
      label: "C3 validation passed after retry",
      status: "done",
      count: `${attempts} attempts`,
    };
  }
  return {
    id: "c3-validation",
    label: "C3 validation retrying",
    status: "in_progress",
    count: `${attempts} attempt${attempts === 1 ? "" : "s"}`,
  };
}

/** Build the H2 P0/P1 row from the H2 executions. */
function p0p1Status(executions: ExperimentExecution[] | undefined): WorkflowItem {
  const p0 = conditionRuns(executions, "H2", "P0");
  const p1 = conditionRuns(executions, "H2", "P1");
  const total = p0.length + p1.length;
  if (total === 0) {
    return { id: "p0p1", label: "P0/P1 generated", status: "pending" };
  }
  const succeededP0 = p0.filter((r) => /succeed|complete|done/i.test(r.status)).length;
  const succeededP1 = p1.filter((r) => /succeed|complete|done/i.test(r.status)).length;
  const doneCount = succeededP0 + succeededP1;
  const status: WorkflowStatusKind = doneCount === total ? "done" : "in_progress";
  return {
    id: "p0p1",
    label: "P0 / P1 generated",
    status,
    count: `${succeededP0} P0 · ${succeededP1} P1`,
  };
}

/**
 * Compose the full 7-phase workflow for one experiment. All status derivation
 * lives here so the React component is purely presentational.
 */
export function buildExperimentWorkflow(
  experiment: ExperimentDetail | null,
  stats: ExperimentStatistics | undefined,
): WorkflowPhase[] {
  if (!experiment) return [];

  const readiness = experiment.readiness;
  const learnerCount = experiment.learner_count;
  const diagnosticCount = experiment.diagnostic_count;
  const focalCount = experiment.focal_learner_count;
  const teacher = stats?.teacher_validation;
  const audit = stats?.source_audit;
  const h1Stats = stats?.h1;
  const h2Stats = stats?.h2;

  // Cheap aggregates over executions
  const executions = experiment.executions;
  const h1Executions = executionsForHypothesis(executions, "H1");
  const h2Executions = executionsForHypothesis(executions, "H2");
  const latestH1At = latestTimestamp(...h1Executions.map((e) => e.finished_at ?? e.started_at));
  const latestH2At = latestTimestamp(...h2Executions.map((e) => e.finished_at ?? e.started_at));

  const h1Packets = h1Executions.flatMap((e) => e.packets ?? []);
  const h2Packets = h2Executions.flatMap((e) => e.packets ?? []);

  return [
    {
      id: "phase-plan",
      title: "Lesson plan",
      description: "The teacher-confirmed lesson plan everything else is derived from.",
      items: [
        {
          id: "plan-created",
          label: "Lesson plan created",
          status: experiment.plan_version_id ? "done" : "pending",
          href: experiment.plan_version_id ? "/lesson-plan" : undefined,
          actionLabel: "Preview plan",
        },
        {
          id: "plan-approved",
          label: "Lesson plan approved / frozen",
          status: readiness.lesson_approved ? "done" : "pending",
          href: experiment.plan_version_id ? "/lesson-plan" : undefined,
          actionLabel: "Preview plan",
        },
      ],
    },
    {
      id: "phase-h1-gen",
      title: "Generation — H1 (C0–C3)",
      description: "Tests curriculum alignment by comparing four conditioning regimes on the same lesson.",
      items: [
        ...H1_CONDITIONS.map((code) => {
          const baseRow = conditionStatus(executions, "H1", code);
          // Done rows preview the generated pack; not-yet-generated rows go
          // to the Test tab so the researcher can trigger a run.
          if (baseRow.status === "done") {
            return {
              ...baseRow,
              href: `/${code.toLowerCase()}`,
              actionLabel: `Preview ${code} pack`,
              timestamp: latestH1At,
            };
          }
          return {
            ...baseRow,
            href: "/run",
            actionLabel: "Open test",
            timestamp: latestH1At,
          };
        }),
        { ...c3ValidationStatus(executions), href: "/run", actionLabel: "Open test", timestamp: latestH1At },
      ],
    },
    {
      id: "phase-teacher",
      title: "Teacher governance",
      description: "C4 — classroom teacher accepts / regenerates / rejects each C3 pack. Process evidence, not H1 main.",
      items: [
        {
          id: "c4",
          label: "C4 teacher decision",
          status: !teacher?.available
            ? "pending"
            : teacher.approved + teacher.regenerate + teacher.rejected === 0
              ? "ready"
              : "in_progress",
          count: teacher
            ? `${teacher.approved} approved · ${teacher.regenerate} regen · ${teacher.rejected} rejected`
            : undefined,
          href: "/results",
          actionLabel: "Review decisions",
        },
      ],
    },
    {
      id: "phase-assessment",
      title: "Assessment & learner state",
      description: "Exit-ticket diagnostic collects learner evidence, derives per-objective state, picks focal cases for H2.",
      items: [
        {
          id: "assessment-created",
          label: "Exit assessment created",
          status: readiness.lesson_approved ? "done" : "pending",
          reason: readiness.lesson_approved ? undefined : "lesson plan not yet approved",
          href: readiness.lesson_approved ? "/assessment" : undefined,
          actionLabel: "Preview assessment",
        },
        {
          id: "assessment-approved",
          label: "Exit assessment approved",
          status: readiness.lesson_approved ? "done" : "pending",
          href: readiness.lesson_approved ? "/assessment" : undefined,
          actionLabel: "Preview assessment",
        },
        {
          id: "submissions",
          label: "Student submissions",
          status:
            diagnosticCount === 0
              ? "pending"
              : diagnosticCount >= learnerCount
                ? "done"
                : "in_progress",
          count: learnerCount > 0 ? `${diagnosticCount} / ${learnerCount}` : `${diagnosticCount}`,
        },
        {
          id: "learner-states",
          label: "Learner states derived",
          status: readiness.learner_evidence_ready ? "done" : "pending",
          count: diagnosticCount > 0 ? `${diagnosticCount} learner${diagnosticCount === 1 ? "" : "s"} scored` : undefined,
        },
        {
          id: "focal",
          label: "Focal cases selected",
          status: focalCount > 0 ? "done" : readiness.learner_evidence_ready ? "ready" : "pending",
          count: focalCount > 0 ? `${focalCount} learner${focalCount === 1 ? "" : "s"}` : undefined,
          href: "/h2",
          actionLabel: "Open H2 setup",
        },
      ],
    },
    {
      id: "phase-h2-gen",
      title: "Personalisation — H2",
      description: "Tests P0 (base pack reused) vs P1 (personalised) on each focal learner.",
      items: [
        {
          ...p0p1Status(executions),
          href: "/run",
          actionLabel: "Open test",
          timestamp: latestH2At,
        },
      ],
    },
    {
      id: "phase-rating",
      title: "Rating",
      description: "Expert raters score H1, H2, and the separate source-grounding audit.",
      items: [
        {
          id: "h1-rating",
          label: "H1 packets assigned / completed",
          status:
            h1Packets.length === 0
              ? "pending"
              : (h1Stats?.n_ratings ?? 0) === 0
                ? "ready"
                : "in_progress",
          count: `${h1Stats?.n_ratings ?? 0} ratings · ${h1Packets.length} packets`,
          href: "/results",
          actionLabel: "View progress",
        },
        {
          id: "h2-rating",
          label: "H2 packets assigned / completed",
          status:
            h2Packets.length === 0
              ? "pending"
              : (h2Stats?.n_ratings ?? 0) === 0
                ? "ready"
                : "in_progress",
          count: `${h2Stats?.n_ratings ?? 0} ratings · ${h2Packets.length} packets`,
          href: "/results",
          actionLabel: "View progress",
        },
        {
          id: "source-audit",
          label: "Source audit sampled / completed",
          status:
            !audit || audit.n_items === 0
              ? "pending"
              : audit.n_ratings === 0
                ? "ready"
                : "in_progress",
          count: audit
            ? `${audit.n_ratings} ratings on ${audit.n_items} items`
            : undefined,
          href: "/results",
          actionLabel: "View progress",
        },
      ],
    },
    {
      id: "phase-outputs",
      title: "Outputs",
      description: "Downloadable artefacts for the thesis writeup — rendered packs, ratings CSV, audit pack PDF.",
      items: [
        {
          id: "exports",
          label: "Exports ready",
          status:
            (h1Stats?.n_ratings ?? 0) + (h2Stats?.n_ratings ?? 0) > 0 ? "ready" : "pending",
          href: "/results",
          actionLabel: "Open Results",
        },
      ],
    },
  ];
}

/**
 * Pick the single next action the researcher should take, based on the
 * workflow state. Walks the rows in declared order and returns the first
 * `pending` or `ready` item with a click-through.
 */
export function nextAction(phases: WorkflowPhase[]): {
  label: string;
  href: string | undefined;
} | null {
  for (const phase of phases) {
    for (const item of phase.items) {
      if ((item.status === "ready" || item.status === "pending") && item.href) {
        return { label: `${phase.title} — ${item.label}`, href: item.href };
      }
    }
  }
  return null;
}

/** Pull the rows that need researcher attention (failed / retrying). */
export function attentionItems(phases: WorkflowPhase[]): WorkflowItem[] {
  return phases.flatMap((phase) => phase.items.filter((item) => item.status === "failed"));
}
