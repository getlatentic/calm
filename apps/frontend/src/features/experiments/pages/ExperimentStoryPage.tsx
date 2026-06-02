"use client";

import { useState } from "react";
import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { JourneyDiagnostic } from "../components/JourneyDiagnostic";
import { JourneyPack } from "../components/JourneyPack";
import { JourneySlide, JourneySlides } from "../components/JourneySlides";
import { StoryLessonPlan } from "../components/StoryLessonPlan";
import { StoryStepTrace } from "../components/StoryStepTrace";
import { useDiagnosticQuestions } from "../hooks/useDiagnosticQuestions";
import { useExperiment } from "../hooks/useExperiments";
import { useExperimentComparison } from "../hooks/useExperimentComparison";
import { useExperimentRatings } from "../hooks/useExperimentResults";
import { useExperimentStory } from "../hooks/useExperimentStory";

const BAND_LABEL: Record<string, string> = {
  remediate: "Remediate",
  reinforce: "Reinforce",
  extend: "Extend",
  mixed_or_misconception: "Mixed / misconception",
};

/**
 * The Experiment Story: one experiment's pipeline as a progressive slide deck —
 * lesson → exit diagnostic → learner band → class base pack → personalised pack →
 * ratings — rendered with the real artefacts. Each LLM-backed step carries a
 * "Show how this was generated" drill-down that replays the generation log that
 * produced it, so the story is both readable and traceable to the raw LLM calls.
 */
export default function ExperimentStoryPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const comparison = useExperimentComparison(experimentId);
  const ratings = useExperimentRatings(experimentId);
  const story = useExperimentStory(experimentId);
  const planVersionId = experimentQuery.data?.plan_version_id;
  const diagnostic = useDiagnosticQuestions(planVersionId);

  const bands = comparison.data?.h2_bands ?? [];
  const [bandLearner, setBandLearner] = useState<string | null>(null);
  const band = bands.find((entry) => entry.learner_id === bandLearner) ?? bands[0];

  const experiment = experimentQuery.data;
  const lessonTitle = experiment?.lesson_title ?? band?.base?.topic ?? "Lesson";
  const bandLabel = band ? (BAND_LABEL[band.band] ?? band.band) : "the learner";

  const stageByKey = Object.fromEntries(
    (story.data?.stages ?? []).map((stage) => [stage.key, stage] as const)
  );
  const traceFor = (key: string) => {
    const stage = stageByKey[key];
    if (!stage) return undefined;
    const correlationIds = stage.correlation_ids;
    return (
      <StoryStepTrace
        correlationId={correlationIds[correlationIds.length - 1] ?? null}
        runCount={correlationIds.length}
        note={stage.note}
      />
    );
  };

  const curriculum = story.data?.curriculum;
  const curriculumChips = [
    { label: "Subject", value: curriculum?.subject },
    { label: "Grade", value: curriculum?.grade },
    { label: "Term", value: curriculum?.term },
    { label: "Week", value: curriculum?.week != null ? String(curriculum.week) : null },
  ].filter((chip) => Boolean(chip.value));

  const slides: JourneySlide[] = [
    {
      title: "Scheme of work",
      subtitle: "Where the teacher started",
      body: (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {curriculumChips.map((chip) => (
              <span
                key={chip.label}
                className="rounded-full border border-(--line) px-3 py-1 text-xs text-(--muted)"
              >
                <span className="font-semibold text-(--ink)">{chip.label}:</span> {chip.value}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-(--panel) px-2 py-1 text-(--muted)">
              {curriculum?.topic ?? "Topic"}
            </span>
            <span className="text-(--muted)">→</span>
            <span className="rounded-lg bg-(--accent-soft) px-2 py-1 font-medium text-(--accent-deep)">
              {curriculum?.subtopic ?? lessonTitle}
            </span>
            <span className="text-xs text-(--muted)">(this lesson)</span>
          </div>
          <p className="text-sm text-(--muted)">
            The teacher picked this subtopic from the scheme of work; the lesson plan that follows is
            what they authored for it.
          </p>
        </div>
      ),
    },
    {
      title: "Lesson plan",
      subtitle: "Authored by the teacher",
      trace: traceFor("lesson_plan"),
      body: <StoryLessonPlan plan={story.data?.lesson_plan} />,
    },
    {
      title: "Exit assessment (MCQ diagnostic)",
      subtitle: "What the student answered",
      trace: traceFor("diagnostic"),
      body: <JourneyDiagnostic objectives={diagnostic.data?.objectives ?? []} />,
    },
    {
      title: "Learner band",
      subtitle: band?.learner_id,
      trace: traceFor("learner_state"),
      body: band ? (
        <div className="flex items-center gap-2">
          <span className="text-sm text-(--ink)">Diagnostic placed this learner in band:</span>
          <Badge variant="accent">{bandLabel}</Badge>
        </div>
      ) : (
        <p className="text-sm italic text-(--muted)">No focal learner for this lesson.</p>
      ),
    },
    {
      title: "Class base study pack",
      subtitle: "The shared C3 base (P0)",
      trace: traceFor("base"),
      body: <JourneyPack manifest={band?.base ?? null} />,
    },
    {
      title: "Personalised study pack",
      subtitle: `P1 — adapted for ${bandLabel}`,
      trace: traceFor("personalised"),
      body: <JourneyPack manifest={band?.personalised ?? null} />,
    },
    {
      title: "Expert ratings",
      subtitle: "From the blinded evaluation",
      trace: traceFor("ratings"),
      body: ratings.data ? (
        <div className="flex flex-wrap gap-4 text-sm">
          <span>
            Mean overall:{" "}
            <span className="font-semibold text-(--ink)">{ratings.data.mean_overall ?? "—"}</span>
          </span>
          {Object.entries(ratings.data.by_hypothesis).map(([hyp, summary]) => (
            <span key={hyp} className="text-(--muted)">
              {hyp}: {summary.mean_overall ?? "—"} ({summary.rating_count})
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm italic text-(--muted)">No ratings yet.</p>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Experiment story
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">{lessonTitle}</h1>
          <p className="text-sm text-(--muted)">
            The pipeline end to end — rendered artefacts, with every generated step traceable
            to its raw LLM calls.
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
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-(--line) bg-white/70 p-3">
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

      <JourneySlides slides={slides} />
    </div>
  );
}
