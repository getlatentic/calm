"use client";

import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import {
  EXPERIMENT_HYPOTHESES,
  ExperimentExecutionCreateRequest,
  ExperimentReadiness,
  Hypothesis,
} from "../lib/experiments";

type ExperimentExecutionLauncherProps = {
  readiness: ExperimentReadiness;
  selectedFocalLearnerCount: number;
  onLaunch: (payload: ExperimentExecutionCreateRequest) => Promise<void>;
  isLaunching: boolean;
};

const fieldClass =
  "rounded-none border border-[color:var(--line)] bg-(--surface) px-4 py-2 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]";

/** Launches H1 or H2 while reflecting the current readiness gates. */
export function ExperimentExecutionLauncher({
  readiness,
  selectedFocalLearnerCount,
  onLaunch,
  isLaunching,
}: ExperimentExecutionLauncherProps) {
  const [hypothesis, setHypothesis] = useState<Hypothesis>("H1");
  const [runtimeNote, setRuntimeNote] = useState("");

  const h2BlockedReason = !readiness.base_pack_ready
    ? "Generate the class-level base pack first."
    : !readiness.learner_evidence_ready
      ? "Collect learner evidence before H2."
      : selectedFocalLearnerCount === 0
        ? "Save at least one focal learner."
        : null;

  const submit = async () => {
    const payload: ExperimentExecutionCreateRequest = {
      hypothesis,
      runtime_snapshot: runtimeNote.trim() ? { note: runtimeNote.trim() } : undefined,
    };
    await onLaunch(payload);
  };

  return (
    <Card variant="glass" padding="lg" className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          Execution launcher
        </p>
        <h3 className="mt-1 text-lg font-semibold text-[color:var(--ink)]">
          Start an experiment execution
        </h3>
      </div>
      <label className="space-y-2">
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
          Hypothesis
        </span>
        <select
          className={fieldClass}
          value={hypothesis}
          onChange={(event) => setHypothesis(event.target.value as Hypothesis)}
        >
          {EXPERIMENT_HYPOTHESES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-2">
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
          Runtime note
        </span>
        <textarea
          className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-(--surface) px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
          placeholder="Optional snapshot or launch note."
          value={runtimeNote}
          onChange={(event) => setRuntimeNote(event.target.value)}
        />
      </label>
      {hypothesis === "H2" && h2BlockedReason && (
        <p className="text-sm text-[color:var(--muted)]">{h2BlockedReason}</p>
      )}
      <Button
        className="w-full md:w-auto"
        disabled={hypothesis === "H2" && Boolean(h2BlockedReason)}
        isLoading={isLaunching}
        onClick={submit}
      >
        Launch {hypothesis}
      </Button>
    </Card>
  );
}
