"use client";

import { useState } from "react";
import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { JourneyDiagnostic } from "../components/JourneyDiagnostic";
import { JourneyPack } from "../components/JourneyPack";
import { JourneyStep } from "../components/JourneyStep";
import { useDiagnosticQuestions } from "../hooks/useDiagnosticQuestions";
import { useExperiment } from "../hooks/useExperiments";
import { useExperimentComparison } from "../hooks/useExperimentComparison";
import { useExperimentRatings } from "../hooks/useExperimentResults";

const BAND_LABEL: Record<string, string> = {
  remediate: "Remediate",
  reinforce: "Reinforce",
  extend: "Extend",
  mixed_or_misconception: "Mixed / misconception",
};

/**
 * Rendered student journey for one representative learner: the pipeline shown as
 * real artefacts step by step — lesson → diagnostic → the learner's band → class
 * base pack → their personalised pack → the experiment's ratings. The presentation
 * counterpart to the raw /replay log: artefacts, not generation logs.
 */
export default function StudentJourneyPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const comparison = useExperimentComparison(experimentId);
  const ratings = useExperimentRatings(experimentId);
  const planVersionId = experimentQuery.data?.plan_version_id;
  const diagnostic = useDiagnosticQuestions(planVersionId);

  const bands = comparison.data?.h2_bands ?? [];
  const [bandLearner, setBandLearner] = useState<string | null>(null);
  const band = bands.find((entry) => entry.learner_id === bandLearner) ?? bands[0];

  const experiment = experimentQuery.data;
  const lessonTitle = experiment?.lesson_title ?? band?.base?.topic ?? "Lesson";

  return (
    <main className="mx-auto w-full max-w-[60rem] px-6 py-10">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Student journey
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">{lessonTitle}</h1>
          <p className="text-sm text-(--muted)">
            One representative learner, end to end — rendered, not logged.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/research/experiments/${experimentId}/compare`}>
            <Button variant="secondary">Compare conditions</Button>
          </Link>
          <Link href={`/research/experiments/${experimentId}/results`}>
            <Button variant="ghost">Results</Button>
          </Link>
        </div>
      </header>

      {bands.length > 0 ? (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-(--line) bg-white/70 p-3">
          <span className="text-xs font-semibold text-(--muted)">Representative learner</span>
          <div className="flex flex-wrap gap-1">
            {bands.map((entry) => (
              <button
                key={entry.learner_id}
                type="button"
                onClick={() => setBandLearner(entry.learner_id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  entry.learner_id === band?.learner_id
                    ? "bg-(--accent) text-white"
                    : "border border-(--line) text-(--muted) hover:border-(--accent)"
                }`}
              >
                {BAND_LABEL[entry.band] ?? entry.band}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-4">
        <JourneyStep
          index={1}
          title="Lesson"
          subtitle={[experiment?.subject_name, experiment?.grade_level].filter(Boolean).join(" · ")}
        >
          <p className="text-sm text-(--ink)">{lessonTitle}</p>
          <ul className="mt-2 space-y-1 text-sm text-(--muted)">
            {(diagnostic.data?.objectives ?? []).map((objective) => (
              <li key={objective.lesson_objective_id}>
                • {objective.objective_text ?? objective.lesson_objective_id}
              </li>
            ))}
          </ul>
        </JourneyStep>

        <JourneyStep index={2} title="Exit assessment (MCQ diagnostic)" subtitle="What the student answered">
          <JourneyDiagnostic objectives={diagnostic.data?.objectives ?? []} />
        </JourneyStep>

        <JourneyStep index={3} title="Learner state" subtitle={band?.learner_id}>
          {band ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-(--ink)">Diagnostic placed this learner in band:</span>
              <Badge variant="accent">{BAND_LABEL[band.band] ?? band.band}</Badge>
            </div>
          ) : (
            <p className="text-sm italic text-(--muted)">No focal learner for this lesson.</p>
          )}
        </JourneyStep>

        <JourneyStep index={4} title="Class base study pack" subtitle="The shared C3 base (P0)">
          <JourneyPack manifest={band?.base ?? null} />
        </JourneyStep>

        <JourneyStep
          index={5}
          title="Personalised study pack"
          subtitle={`P1 — adapted for ${band ? BAND_LABEL[band.band] ?? band.band : "the learner"}`}
        >
          <JourneyPack manifest={band?.personalised ?? null} />
        </JourneyStep>

        <JourneyStep index={6} title="Expert ratings" subtitle="From the blinded evaluation">
          {ratings.data ? (
            <div className="flex flex-wrap gap-4 text-sm">
              <span>
                Mean overall:{" "}
                <span className="font-semibold text-(--ink)">
                  {ratings.data.mean_overall ?? "—"}
                </span>
              </span>
              {Object.entries(ratings.data.by_hypothesis).map(([hyp, summary]) => (
                <span key={hyp} className="text-(--muted)">
                  {hyp}: {summary.mean_overall ?? "—"} ({summary.rating_count})
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm italic text-(--muted)">No ratings yet.</p>
          )}
        </JourneyStep>
      </div>
    </main>
  );
}
