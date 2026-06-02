"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { SectionCompare } from "../components/SectionCompare";
import { useExperimentComparison } from "../hooks/useExperimentComparison";
import { ComparePackManifest } from "../lib/experiments";

const H1_LABEL: Record<string, string> = {
  C0: "C0 · objective only",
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

/** A small pill-group selector for choosing what to compare. */
function Pills({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            option.value === value
              ? "bg-(--accent) text-white"
              : "border border-(--line) text-(--muted) hover:border-(--accent)"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Side-by-side condition comparison for one lesson, rendered as real study-pack
 * content and aligned section-by-section. Pick any two H1 conditions (C0→C3) to
 * compare grounding, and a band to compare its base (P0) vs personalised (P1) pack.
 */
export default function ExperimentComparePage({ experimentId }: { experimentId: string }) {
  const { data, isLoading, isError } = useExperimentComparison(experimentId);

  const h1Map = useMemo(() => {
    const map: Record<string, ComparePackManifest | null> = {};
    (data?.h1 ?? []).forEach((condition) => {
      map[condition.condition_code] = condition.manifest;
    });
    return map;
  }, [data]);
  const h1Codes = useMemo(() => (data?.h1 ?? []).map((c) => c.condition_code), [data]);

  const [h1Left, setH1Left] = useState("C0");
  const [h1Right, setH1Right] = useState("C3");
  const [bandLearner, setBandLearner] = useState<string | null>(null);

  const activeBand =
    (data?.h2_bands ?? []).find((band) => band.learner_id === bandLearner) ?? data?.h2_bands?.[0];

  const h1Options = h1Codes.map((code) => ({ value: code, label: code }));
  const bandOptions = (data?.h2_bands ?? []).map((band) => ({
    value: band.learner_id,
    label: BAND_LABEL[band.band] ?? band.band,
  }));

  return (
    <main className="mx-auto w-full max-w-[80rem] px-6 py-10">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Compare conditions
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">Curriculum alignment &amp; personalisation</h1>
          <p className="text-sm text-(--muted)">Same lesson, compared section-by-section.</p>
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
              <Badge variant="outline">class-level base pack · no learner</Badge>
            </div>
            {h1Codes.length === 0 ? (
              <p className="text-sm text-(--muted)">No H1 execution found for this lesson.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-(--line) bg-white/70 p-3">
                  <span className="text-xs font-semibold text-(--muted)">Compare</span>
                  <Pills options={h1Options} value={h1Left} onChange={setH1Left} />
                  <span className="text-xs text-(--muted)">vs</span>
                  <Pills options={h1Options} value={h1Right} onChange={setH1Right} />
                </div>
                <SectionCompare
                  leftLabel={H1_LABEL[h1Left] ?? h1Left}
                  rightLabel={H1_LABEL[h1Right] ?? h1Right}
                  left={h1Map[h1Left] ?? null}
                  right={h1Map[h1Right] ?? null}
                />
              </>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-(--ink)">H2 · Personalisation by band</h2>
              <Badge variant="outline">base (P0) vs personalised (P1)</Badge>
            </div>
            {bandOptions.length === 0 || !activeBand ? (
              <p className="text-sm text-(--muted)">No H2 execution found for this lesson.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-(--line) bg-white/70 p-3">
                  <span className="text-xs font-semibold text-(--muted)">Band</span>
                  <Pills
                    options={bandOptions}
                    value={activeBand.learner_id}
                    onChange={setBandLearner}
                  />
                  <span className="text-[11px] text-(--muted)">{activeBand.learner_id}</span>
                </div>
                <SectionCompare
                  leftLabel="Base (P0)"
                  rightLabel="Personalised (P1)"
                  rightBadge={BAND_LABEL[activeBand.band] ?? activeBand.band}
                  left={activeBand.base}
                  right={activeBand.personalised}
                />
              </>
            )}
          </section>
        </div>
      ) : null}
    </main>
  );
}
