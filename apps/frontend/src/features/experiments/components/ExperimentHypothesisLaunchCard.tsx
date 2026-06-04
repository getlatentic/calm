"use client";

import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import {
  ExperimentExecutionCreateRequest,
  ExperimentReadiness,
  Hypothesis,
} from "../lib/experiments";

type ExperimentHypothesisLaunchCardProps = {
  hypothesis: Hypothesis;
  readiness: ExperimentReadiness;
  selectedFocalLearnerCount: number;
  isLaunching: boolean;
  onLaunch: (payload: ExperimentExecutionCreateRequest) => Promise<void>;
};

/** Launches a single hypothesis lane without mixing H1 and H2 controls together. */
export function ExperimentHypothesisLaunchCard({
  hypothesis,
  readiness,
  selectedFocalLearnerCount,
  isLaunching,
  onLaunch,
}: ExperimentHypothesisLaunchCardProps) {
  const [runtimeNote, setRuntimeNote] = useState("");
  const title =
    hypothesis === "H1"
      ? "Run curriculum-alignment execution"
      : "Run personalization execution";
  const blockedReason =
    hypothesis === "H1"
      ? !readiness.h1_ready
        ? "Approve the lesson baseline before launching H1."
        : null
      : !readiness.base_pack_ready
        ? "Generate and approve the class-level base pack first."
        : !readiness.learner_evidence_ready
          ? "Collect learner evidence before launching H2."
          : selectedFocalLearnerCount === 0
            ? "Save at least one focal learner before launching H2."
            : null;

  const submit = async () => {
    await onLaunch({
      hypothesis,
      runtime_snapshot: runtimeNote.trim() ? { note: runtimeNote.trim() } : undefined,
    });
  };

  return (
    <Card variant="glass" padding="lg" className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
          {hypothesis} lab
        </p>
        <h3 className="mt-1 text-lg font-semibold text-[color:var(--ink)]">{title}</h3>
      </div>
      <p className="text-sm text-[color:var(--muted)]">
        {hypothesis === "H1"
          ? "This lane evaluates the baseline across the full C0–C4 condition set."
          : "This lane evaluates personalized outputs against learner evidence using P0 and P1."}
      </p>
      <label className="block space-y-2">
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--muted)]">
          Runtime note
        </span>
        <textarea
          className="min-h-28 w-full rounded-2xl border border-[color:var(--line)] bg-(--surface) px-4 py-3 text-sm text-[color:var(--ink)] outline-none transition focus:border-[color:var(--accent)]"
          placeholder="Optional launch note."
          value={runtimeNote}
          onChange={(event) => setRuntimeNote(event.target.value)}
        />
      </label>
      {blockedReason && <p className="text-sm text-[color:var(--muted)]">{blockedReason}</p>}
      <Button
        className="w-full md:w-auto"
        disabled={Boolean(blockedReason)}
        isLoading={isLaunching}
        onClick={submit}
      >
        Launch {hypothesis}
      </Button>
    </Card>
  );
}
