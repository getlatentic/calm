import type { ExperimentDetail } from "@/features/experiments/lib/experiments";
import { useStudyRaterSchedule } from "@/features/study-ratings/useStudyRatings";
import { Section } from "@/shared/components/ui/Section";

import { assertNever } from "@/shared/lib/assertNever";

import { LearnerRaterView, resolveClassNoteView, resolveLearnerRaterView, type ClassNoteView } from "../lib/assignmentViews";
import type { ExperimentAssignments } from "../types";
import { Description } from "./AssignmentParts";
import { LearnerRaterList } from "./LearnerRaterList";
import { RaterChips } from "./RaterChips";
import { NotInPart2, Part1Schedule, Part2Schedule } from "./StudySchedule";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

function ClassNoteRaters({ view, base }: { view: ClassNoteView; base: string }) {
  switch (view.kind) {
    case "schedule":
      return <Part1Schedule sets={view.sets} base={base} />;
    case "assigned":
      return <RaterChips raters={view.raters} />;
    default:
      return assertNever(view);
  }
}

function LearnerRaters({ view, base }: { view: LearnerRaterView; base: string }) {
  switch (view.kind) {
    case "compared":
      return <Part2Schedule sets={view.sets} slots={view.slots} base={base} />;
    case "leftOut":
      return <NotInPart2 compared={view.compared} />;
    case "assigned":
      return <LearnerRaterList slots={view.slots} />;
    case "none":
      return <Description>None.</Description>;
    default:
      return assertNever(view);
  }
}

/**
 * An ended experiment's raters, read only: the study's rater schedule for its lesson, or,
 * for an experiment run in the app, whoever was assigned before it ended. Nothing assigns.
 */
export function ConcludedRaters({
  experiment,
  view,
}: {
  experiment: ExperimentDetail;
  view: ExperimentAssignments;
}) {
  const { data: schedule, isLoading } = useStudyRaterSchedule(experiment.experiment_id);
  if (isLoading) return <ContentSkeleton label="Loading" />;

  const base = `/research/experiments/${experiment.experiment_id}`;
  const part1 = (schedule?.sets ?? []).filter((set) => set.part === 1);
  const part2 = (schedule?.sets ?? []).filter((set) => set.part === 2);
  const part1Aside = part1.length > 0 ? "2 raters per note" : null;
  const part2Aside = part2.length > 0 ? "2 raters per learner" : null;
  const classNote = resolveClassNoteView(part1, view);

  return (
    <>
      <Section title="Class revision notes" aside={part1Aside}>
        <ClassNoteRaters view={classNote} base={base} />
      </Section>

      <Section title="Learner revision notes" aside={part2Aside}>
        <LearnerRaters view={resolveLearnerRaterView(schedule, view)} base={base} />
      </Section>
    </>
  );
}
