import type { ExperimentDetail } from "@/features/experiments/lib/experiments";

import { useStudyRaterSchedule } from "@/features/study-ratings/useStudyRatings";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Section } from "@/shared/components/ui/Section";
import { assertNever } from "@/shared/lib/assertNever";

import type { ExperimentAssignments } from "../types";

import {
  type ClassNoteView,
  LearnerRaterView,
  resolveClassNoteView,
  resolveLearnerRaterView,
} from "../lib/assignmentViews";
import { Description } from "./AssignmentParts";
import { LearnerRaterList } from "./LearnerRaterList";
import { RaterChips } from "./RaterChips";
import { NotInPart2, Part1Schedule, Part2Schedule } from "./StudySchedule";

function ClassNoteRaters({ view, base }: { base: string; view: ClassNoteView }) {
  switch (view.kind) {
    case "assigned":
      return <RaterChips raters={view.raters} />;
    case "schedule":
      return <Part1Schedule base={base} sets={view.sets} />;
    default:
      return assertNever(view);
  }
}

function LearnerRaters({ view, base }: { base: string; view: LearnerRaterView }) {
  switch (view.kind) {
    case "assigned":
      return <LearnerRaterList slots={view.slots} />;
    case "compared":
      return <Part2Schedule base={base} sets={view.sets} slots={view.slots} />;
    case "leftOut":
      return <NotInPart2 compared={view.compared} />;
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
export function ConcludedRaters({ experiment, view }: { experiment: ExperimentDetail; view: ExperimentAssignments }) {
  const { data: schedule, isLoading } = useStudyRaterSchedule(experiment.experiment_id);
  if (isLoading) {
    return <ContentSkeleton label="Loading" />;
  }

  const base = `/research/experiments/${experiment.experiment_id}`;
  const part1 = (schedule?.sets ?? []).filter((set) => set.part === 1);
  const part2 = (schedule?.sets ?? []).filter((set) => set.part === 2);
  const part1Aside = part1.length > 0 ? "2 raters per note" : null;
  const part2Aside = part2.length > 0 ? "2 raters per learner" : null;
  const classNote = resolveClassNoteView(part1, view);

  return (
    <>
      <Section aside={part1Aside} title="Class revision notes">
        <ClassNoteRaters base={base} view={classNote} />
      </Section>

      <Section aside={part2Aside} title="Learner revision notes">
        <LearnerRaters base={base} view={resolveLearnerRaterView(schedule, view)} />
      </Section>
    </>
  );
}
