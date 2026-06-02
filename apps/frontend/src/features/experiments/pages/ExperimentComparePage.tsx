"use client";

import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { ComparePack } from "../components/ComparePack";
import { useExperimentComparison } from "../hooks/useExperimentComparison";

const H1_LABEL: Record<string, string> = {
  C0: "C0 · objective-only",
  C1: "C1 · lesson steps",
  C2: "C2 · + retrieval",
  C3: "C3 · grounded base",
};

const BAND_LABEL: Record<string, string> = {
  remediate: "Remediate",
  reinforce: "Reinforce",
  extend: "Extend",
  mixed_or_misconception: "Mixed / misconception",
};

/**
 * Side-by-side condition comparison for one lesson, rendered as real study-pack
 * content: the H1 curriculum-alignment ablation (C0→C3 base packs) and the H2
 * personalisation per learner band (shared base vs P1). The analytical/presentation
 * counterpart to the rater UI (which shows these blinded + separate).
 */
export default function ExperimentComparePage({ experimentId }: { experimentId: string }) {
  const { data, isLoading, isError } = useExperimentComparison(experimentId);

  return (
    <main className="mx-auto w-full max-w-[80rem] px-6 py-10">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Compare conditions
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">Curriculum alignment &amp; personalisation</h1>
          <p className="text-sm text-(--muted)">
            The same lesson rendered across conditions — the actual learner-facing packs.
          </p>
        </div>
        <Link href={`/research/experiments/${experimentId}/results`}>
          <Button variant="ghost">Back to results</Button>
        </Link>
      </header>

      {isError ? <p className="mb-4 text-sm text-rose-600">Couldn&apos;t load the comparison.</p> : null}
      {isLoading ? <p className="text-sm text-(--muted)">Loading packs…</p> : null}

      {data ? (
        <div className="space-y-10">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-(--ink)">H1 · Curriculum-alignment ablation</h2>
              <Badge variant="outline">class-level base pack</Badge>
            </div>
            <p className="text-sm text-(--muted)">
              Same lesson, increasing curriculum grounding C0 → C3 (no learner involved).
            </p>
            {data.h1.length === 0 ? (
              <p className="text-sm text-(--muted)">No H1 execution found for this lesson.</p>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-2">
                {data.h1.map((condition) => (
                  <ComparePack
                    key={condition.condition_code}
                    label={H1_LABEL[condition.condition_code] ?? condition.condition_code}
                    tone={condition.condition_code === "C3" ? "candidate" : "base"}
                    manifest={condition.manifest}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-(--ink)">H2 · Personalisation by band</h2>
              <Badge variant="outline">base (P0) vs personalised (P1)</Badge>
            </div>
            <p className="text-sm text-(--muted)">
              One focal learner per band — the shared C3 base vs their personalised P1 pack.
            </p>
            {data.h2_bands.length === 0 ? (
              <p className="text-sm text-(--muted)">No H2 execution found for this lesson.</p>
            ) : (
              <div className="space-y-6">
                {data.h2_bands.map((band) => (
                  <div key={band.learner_id} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="accent">{BAND_LABEL[band.band] ?? band.band}</Badge>
                      <span className="text-xs text-(--muted)">{band.learner_id}</span>
                    </div>
                    <div className="flex gap-4 overflow-x-auto pb-2">
                      <ComparePack label="Base (P0)" tone="base" manifest={band.base} />
                      <ComparePack
                        label="Personalised (P1)"
                        sublabel={BAND_LABEL[band.band] ?? band.band}
                        tone="candidate"
                        manifest={band.personalised}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </main>
  );
}
