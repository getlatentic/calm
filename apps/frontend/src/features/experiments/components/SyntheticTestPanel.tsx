"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";

import { useLaunchExperimentExecution } from "../hooks/useExperiments";
import { useSyntheticRate, useSyntheticStudents } from "../hooks/useExperimentResults";

const QUEUED = "Queued — runs in the background (LLM). Refresh in ~1 min to see results.";

/**
 * Browser control panel to drive the whole synthetic test end to end: a synthetic
 * class answers the diagnostic (seeds H2 focal learners), run the H1/H2 executions,
 * and synthetic expert-teacher raters score the packets — then view the story,
 * comparison, and statistics. Lets a researcher validate the full pipeline before a
 * real test, without real students or raters.
 */
export function SyntheticTestPanel({ experimentId }: { experimentId: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const syntheticStudents = useSyntheticStudents(experimentId);
  const syntheticRate = useSyntheticRate(experimentId);
  const launch = useLaunchExperimentExecution(experimentId);

  const note = (message: string) => setStatus(message);
  const fail = () => setStatus("Something went wrong — check the backend logs.");
  const busy =
    syntheticStudents.isPending || syntheticRate.isPending || launch.isPending;

  const step = (label: string, n: number, onClick: () => void, pending: boolean) => (
    <div className="flex items-center gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-(--accent) text-xs font-semibold text-white">
        {n}
      </span>
      <Button size="sm" variant="secondary" onClick={onClick} disabled={busy} isLoading={pending}>
        {label}
      </Button>
    </div>
  );

  return (
    <div className="space-y-4 rounded-2xl border border-(--line) bg-white/70 p-4">
      <div className="space-y-3">
        {step(
          "Synthetic class answers the diagnostic",
          1,
          () =>
            syntheticStudents.mutate(6, {
              onSuccess: () => note(`6 synthetic students queued. ${QUEUED}`),
              onError: fail,
            }),
          syntheticStudents.isPending
        )}
        {step(
          "Run H1 (C0–C3)",
          2,
          () =>
            launch.mutate(
              { hypothesis: "H1" },
              { onSuccess: () => note(`H1 execution queued. ${QUEUED}`), onError: fail }
            ),
          launch.isPending
        )}
        {step(
          "Run H2 (P0/P1 per band)",
          3,
          () =>
            launch.mutate(
              { hypothesis: "H2", focal_case_count: 4 },
              { onSuccess: () => note(`H2 execution queued. ${QUEUED}`), onError: fail }
            ),
          launch.isPending
        )}
        {step(
          "Synthetic rate (expert teachers)",
          4,
          () =>
            syntheticRate.mutate(undefined, {
              onSuccess: () => note(`Synthetic rating queued. ${QUEUED}`),
              onError: fail,
            }),
          syntheticRate.isPending
        )}
      </div>

      {status ? (
        <p className="rounded-xl border border-(--line) bg-(--panel)/50 px-3 py-2 text-xs text-(--muted)">
          {status}
        </p>
      ) : null}

      <p className="text-[11px] text-(--muted)">
        Packets must be exported between the runs (step 2/3) and rating (step 4) — do that on the{" "}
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
