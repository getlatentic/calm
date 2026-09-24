import { Card } from "@/shared/components/ui/Card";
import { useLessonNote } from "@/features/content/hooks/useLessonNote";
import { JourneyPack } from "@/features/experiments/components/JourneyPack";
import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";
import {
  InstrumentDetails,
  ObjectiveScores,
  RaterSets,
} from "@/features/study-ratings/RatingParts";
import { useStudyInstrument, useStudyRatings } from "@/features/study-ratings/useStudyRatings";

import { ObjectiveTaught } from "./ObjectiveTaught";
import { lessonObjectives, sectionsFor } from "./objectives";
import { usePackManifest } from "./usePackManifest";

function Heading({ children }: { children: string }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
      {children}
    </p>
  );
}

/**
 * A Part 1 revision note as its raters met it: objective by objective, what the teacher taught
 * beside the part of the note that addresses it, then each rater's scores for that objective.
 */
export function Part1Review({ planVersionId, noteId }: { planVersionId: string; noteId: string }) {
  const plan = usePlanVersion(planVersionId);
  const note = useLessonNote(planVersionId);
  const manifest = usePackManifest(noteId);
  const ratings = useStudyRatings(noteId);
  const instrument = useStudyInstrument();

  if (plan.isLoading || note.isLoading || manifest.isLoading || ratings.isLoading || instrument.isLoading) {
    return <p className="text-sm text-(--muted)">Loading the note and its ratings…</p>;
  }
  if (!plan.data || !manifest.data || !ratings.data || !instrument.data) {
    return <p className="text-sm text-(--danger-ink)">Couldn&apos;t load this note and its ratings.</p>;
  }
  const objectives = lessonObjectives(plan.data.session_plan);
  const criteria = instrument.data.part_1;
  return (
    <div className="space-y-4">
      <Card padding="lg" className="space-y-3">
        <Heading>The study&apos;s ratings · read only</Heading>
        <p className="text-sm text-(--ink-2)">
          As on the rating documents: each learning objective in turn, with what the teacher taught
          for it, the part of the revision note that addresses it, and the scores. There was no
          overall score for the whole note.
        </p>
        <InstrumentDetails criteria={criteria} instrument={instrument.data} comparative={false} />
        <RaterSets documents={ratings.data.documents} noteLabel="this note" />
      </Card>
      {objectives.map((objective, index) => (
        <Card key={objective.id} padding="lg" className="space-y-4">
          <div className="space-y-1">
            <Heading>{`Objective ${index + 1} of ${objectives.length}`}</Heading>
            <h2 className="text-lg font-semibold text-(--ink)">{objective.text}</h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="min-w-0 space-y-2">
              <Heading>What the teacher taught</Heading>
              <ObjectiveTaught objective={objective} note={note.manifest} />
            </section>
            <section className="min-w-0 space-y-2">
              <Heading>The revision note for this objective</Heading>
              <JourneyPack
                manifest={{ ...manifest.data, steps: sectionsFor(manifest.data, objective.id) }}
              />
            </section>
          </div>
          <section className="space-y-2">
            <Heading>The scores</Heading>
            <ObjectiveScores
              scores={ratings.data.scores.filter((s) => s.lesson_objective_id === objective.id)}
              criteria={criteria}
            />
          </section>
        </Card>
      ))}
      <details className="rounded-2xl border border-(--line) bg-(--surface) p-4">
        <summary className="cursor-pointer text-sm font-semibold text-(--accent-deep)">
          The whole revision note, straight through
        </summary>
        <div className="mt-3">
          <JourneyPack manifest={manifest.data} />
        </div>
      </details>
    </div>
  );
}
