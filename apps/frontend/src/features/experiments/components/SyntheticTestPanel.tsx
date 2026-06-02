"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";

import { ExperimentReadiness } from "../lib/experiments";
import { useLaunchExperimentExecution } from "../hooks/useExperiments";
import { useSyntheticRate, useSyntheticStudents } from "../hooks/useExperimentResults";
import { useSyntheticProgress } from "../hooks/useSyntheticProgress";
import { SyntheticProgressLine } from "./SyntheticProgressLine";

const LIVE = "Running live below — no need to refresh.";

/**
 * Research-only pre-test harness: a dry run of the whole pipeline with synthetic LLM
 * students + synthetic expert-teacher raters, ahead of (and independent of) the real
 * test with real focal learners and real raters. A synthetic class answers the diagnostic
 * via the real submit path (so each student's study pack is generated exactly as for a real
 * student), the H1/H2 executions run, and synthetic raters score every pack — all streamed
 * live over a WebSocket. Step 1 unlocks only once the class-level base pack is approved.
 */
export function SyntheticTestPanel({
  experimentId,
  readiness,
}: {
  experimentId: string;
  readiness?: ExperimentReadiness;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const syntheticStudents = useSyntheticStudents(experimentId);
  const syntheticRate = useSyntheticRate(experimentId);
  const launch = useLaunchExperimentExecution(experimentId);
  const progress = useSyntheticProgress(experimentId);

  const basePackApproved = readiness?.base_pack_approved ?? false;
  const note = (message: string) => setStatus(message);
  const fail = () => setStatus("Something went wrong — check the backend logs.");
  const busy = syntheticStudents.isPending || syntheticRate.isPending || launch.isPending;

  const step = (
    label: string,
    n: number,
    onClick: () => void,
    pending: boolean,
    disabled = false
  ) => (
    <div className="flex items-center gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-(--accent) text-xs font-semibold text-white">
        {n}
      </span>
      <Button
        size="sm"
        variant="secondary"
        onClick={onClick}
        disabled={busy || disabled}
        isLoading={pending}
      >
        {label}
      </Button>
    </div>
  );

  return (
    <div className="space-y-4 rounded-2xl border border-(--line) bg-white/70 p-4">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-(--accent-deep)">
          Pre-test (synthetic) — dry run
        </p>
        <p className="text-[11px] text-(--muted)">
          A research-only rehearsal of the full pipeline with synthetic students + expert-teacher
          raters. Independent of the real focal learners and real raters. Prefer a real run?{" "}
          <Link href="/student/exit-assessment" className="text-(--accent-deep) hover:underline">
            real students take the exit assessment
          </Link>
          .
        </p>
      </div>

      <div className="space-y-3">
        {step(
          "Synthetic class answers the diagnostic",
          1,
          () =>
            syntheticStudents.mutate(6, {
              onSuccess: () => note(`6 synthetic students queued. ${LIVE}`),
              onError: fail,
            }),
          syntheticStudents.isPending,
          !basePackApproved
        )}
        {!basePackApproved ? (
          <p className="pl-9 text-[11px] text-amber-600">
            Approve the class-level base pack first to unlock the synthetic class.
          </p>
        ) : null}
        <SyntheticProgressLine label="Synthetic students" event={progress.students} />

        {step(
          "Run H1 (C0–C3)",
          2,
          () =>
            launch.mutate(
              { hypothesis: "H1" },
              { onSuccess: () => note("H1 execution queued."), onError: fail }
            ),
          launch.isPending
        )}
        {step(
          "Run H2 (P0/P1 per band)",
          3,
          () =>
            launch.mutate(
              { hypothesis: "H2", focal_case_count: 4 },
              { onSuccess: () => note("H2 execution queued."), onError: fail }
            ),
          launch.isPending
        )}
        {step(
          "Synthetic rate (expert teachers)",
          4,
          () =>
            syntheticRate.mutate(undefined, {
              onSuccess: () => note(`Synthetic rating queued. ${LIVE}`),
              onError: fail,
            }),
          syntheticRate.isPending
        )}
        <SyntheticProgressLine label="Synthetic raters" event={progress.ratings} />
      </div>

      {status ? (
        <p className="rounded-xl border border-(--line) bg-(--panel)/50 px-3 py-2 text-xs text-(--muted)">
          {status}
        </p>
      ) : null}

      <p className="text-[11px] text-(--muted)">
        Export packets between the runs (step 2/3) and rating (step 4) on the{" "}
        <Link href={`/research/experiments/${experimentId}`} className="text-(--accent-deep) hover:underline">
          experiment page
        </Link>{" "}
        if this is a fresh run. Then view the{" "}
        <Link href={`/research/experiments/${experimentId}/story`} className="text-(--accent-deep) hover:underline">
          story
        </Link>{" "}
        ·{" "}
        <Link href={`/research/experiments/${experimentId}/compare`} className="text-(--accent-deep) hover:underline">
          compare
        </Link>{" "}
        · stats below.
      </p>
    </div>
  );
}
