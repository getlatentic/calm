import { Badge } from "@/shared/components/ui/Badge";
import { Card } from "@/shared/components/ui/Card";
import { useLessonNote } from "@/features/content/hooks/useLessonNote";
import { JourneyPack } from "@/features/experiments/components/JourneyPack";
import type { ComparePackManifest } from "@/features/experiments/lib/experiments";
import type { ObjectiveStateRow } from "@/features/experiments/lib/learnerState";
import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";
import { ClassworkAnswers } from "@/features/study-classwork/ClassworkAnswers";
import { useLearnerClasswork } from "@/features/study-classwork/useLearnerClasswork";
import {
  InstrumentDetails,
  ObjectiveJudgements,
  RaterSets,
} from "@/features/study-ratings/RatingParts";
import { useStudyInstrument, useStudyRatings } from "@/features/study-ratings/useStudyRatings";

import { ObjectiveTaught } from "./ObjectiveTaught";
import { comparedObjectives, lessonObjectives, sectionsFor, LessonObjective } from "./objectives";
import { usePackManifest } from "./usePackManifest";

function Heading({ children }: { children: string }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
      {children}
    </p>
  );
}

function TwoNotes({
  objective,
  p0,
  p1,
}: {
  objective: LessonObjective;
  p0: ComparePackManifest;
  p1: ComparePackManifest;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="min-w-0 space-y-2">
        <Heading>P0 · the class revision note</Heading>
        <JourneyPack manifest={{ ...p0, steps: sectionsFor(p0, objective.id) }} />
      </section>
      <section className="min-w-0 space-y-2">
        <Heading>P1 · personalised to this learner</Heading>
        <JourneyPack manifest={{ ...p1, steps: sectionsFor(p1, objective.id) }} />
      </section>
    </div>
  );
}

/**
 * A Part 2 comparison as its raters met it. Only the objectives the learner has marked class work
 * for were compared; each is taken in turn with what the teacher taught, the learner's class
 * work on it, the two notes' sections side by side, and each rater's judgement. The objectives
 * without class work follow, for context, as the documents gave them.
 */
export function Part2Review({
  planVersionId,
  learnerId,
  p0Id,
  p1Id,
  states,
}: {
  planVersionId: string;
  learnerId: string;
  p0Id: string;
  p1Id: string;
  states: ObjectiveStateRow[];
}) {
  const plan = usePlanVersion(planVersionId);
  const note = useLessonNote(planVersionId);
  const classwork = useLearnerClasswork(planVersionId, learnerId);
  const p0 = usePackManifest(p0Id);
  const p1 = usePackManifest(p1Id);
  const ratings = useStudyRatings(p1Id);
  const instrument = useStudyInstrument();
  const loading = [plan, classwork, p0, p1, ratings, instrument].some((query) => query.isLoading);
  if (loading || note.isLoading) {
    return <p className="text-sm text-(--muted)">Loading the comparison…</p>;
  }
  if (!plan.data || !classwork.data || !p0.data || !p1.data || !ratings.data || !instrument.data) {
    return <p className="text-sm text-(--danger-ink)">Couldn&apos;t load this comparison.</p>;
  }
  const objectives = lessonObjectives(plan.data.session_plan);
  const compared = comparedObjectives(objectives, classwork.data);
  const comparedList = objectives.filter((objective) => compared.has(objective.id));
  const others = objectives.filter((objective) => !compared.has(objective.id));
  const band = new Map(states.map((state) => [state.objectiveId, state]));
  const criteria = instrument.data.part_2;
  const script = classwork.data.script;
  return (
    <div className="space-y-4">
      <Card padding="lg" className="space-y-3">
        <Heading>The study&apos;s comparison · read only</Heading>
        <p className="text-sm text-(--ink-2)">
          Only the objectives this learner has marked class work for were compared:{" "}
          {comparedList.length} of {objectives.length}. The raters saw the two notes as A and B,
          not knowing which was which.
          {script ? ` Teacher's total on the class work: ${script.teacher_total}.` : ""}
        </p>
        <InstrumentDetails criteria={criteria} instrument={instrument.data} comparative />
        <RaterSets documents={ratings.data.documents} noteLabel="P1" />
      </Card>
      {comparedList.map((objective, index) => {
        const state = band.get(objective.id);
        return (
          <Card key={objective.id} padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <Heading>{`Compared objective ${index + 1} of ${comparedList.length}`}</Heading>
                <h2 className="text-lg font-semibold text-(--ink)">{objective.text}</h2>
              </div>
              {state?.band ? <Badge variant="accent">{state.band}</Badge> : null}
            </div>
            {state?.mastery ? (
              <p className="text-sm text-(--ink-2)">
                {state.mastery}
                {state.misconception ? ` · ${state.misconception}` : ""}
              </p>
            ) : null}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="min-w-0 space-y-2">
                <Heading>What the teacher taught</Heading>
                <ObjectiveTaught objective={objective} note={note.manifest} />
              </section>
              <section className="min-w-0 space-y-2">
                <Heading>The learner&apos;s class work on it</Heading>
                <ClassworkAnswers classwork={classwork.data} objectiveId={objective.id} />
              </section>
            </div>
            <TwoNotes objective={objective} p0={p0.data} p1={p1.data} />
            <section className="space-y-2">
              <Heading>The comparison</Heading>
              <ObjectiveJudgements
                judgements={ratings.data.judgements.filter(
                  (j) => j.lesson_objective_id === objective.id
                )}
                criteria={criteria}
                noteLabel="P1"
              />
            </section>
          </Card>
        );
      })}
      {others.length ? (
        <section className="space-y-2">
          <Heading>Not compared · no marked class work</Heading>
          {others.map((objective) => (
            <details
              key={objective.id}
              className="rounded-2xl border border-(--line) bg-(--surface) p-4"
            >
              <summary className="cursor-pointer text-sm font-semibold text-(--ink)">
                {objective.text}
              </summary>
              <div className="mt-3">
                <TwoNotes objective={objective} p0={p0.data} p1={p1.data} />
              </div>
            </details>
          ))}
        </section>
      ) : null}
    </div>
  );
}
