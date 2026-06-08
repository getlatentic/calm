"use client";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import { useAuthorExperimentPlan, useFreezeExperimentPlan } from "../hooks/useExperiments";

type ExperimentPlanGateProps = {
  experimentId: string;
  /** Null until the teacher authors the experiment's own plan. */
  planVersionId: string | null | undefined;
  /** Set once the plan is frozen (approved) — the freeze that triggers C0–C3. */
  baselineApprovedBy: string | null | undefined;
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";

/**
 * The teacher gate that precedes generation: the assigned teacher authors the
 * experiment's OWN plan (separate from production), then freezes it — exactly the
 * production authoring + approval, scoped to this experiment. Once frozen this
 * renders nothing and the generation flow takes over. The author/freeze endpoints
 * are gated server-side to a teacher who owns the class (a manager bypasses).
 */
export function ExperimentPlanGate({
  experimentId,
  planVersionId,
  baselineApprovedBy,
}: ExperimentPlanGateProps) {
  const author = useAuthorExperimentPlan(experimentId);
  const freeze = useFreezeExperimentPlan(experimentId);

  // Plan frozen → generation owns the surface from here.
  if (planVersionId && baselineApprovedBy) return null;

  if (!planVersionId) {
    return (
      <Card padding="lg" className="space-y-3 border border-(--warning-ink)/30 bg-(--warning-tint)/30">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--warning-ink)">
          Experiment plan · awaiting the teacher
        </p>
        <p className="text-sm text-(--ink)">
          This experiment has no plan yet. The assigned teacher authors the experiment&apos;s own
          lesson plan — separate from their production plan — then freezes it to generate C0–C3.
        </p>
        {author.isError ? (
          <p className="text-sm text-(--danger-ink)">{errorMessage(author.error)}</p>
        ) : null}
        <Button isLoading={author.isPending} onClick={() => author.mutate()}>
          Author the plan
        </Button>
      </Card>
    );
  }

  return (
    <Card padding="lg" className="space-y-3 border border-(--accent)/40 bg-(--accent-soft)/40">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
        Experiment plan · authored (draft)
      </p>
      <p className="text-sm text-(--ink)">
        The plan is authored. <span className="font-semibold">Freeze it</span> — the same teacher
        approval you do in production — to trigger C0–C3.
      </p>
      {freeze.isError ? (
        <p className="text-sm text-(--danger-ink)">{errorMessage(freeze.error)}</p>
      ) : null}
      <Button isLoading={freeze.isPending} onClick={() => freeze.mutate()}>
        Freeze the plan
      </Button>
    </Card>
  );
}
