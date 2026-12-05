import { SectionCompare } from "@calm/react";
import { useState } from "react";

import { LearnerStateTable } from "@/features/experiments/components/LearnerStateTable";
import { StoryLessonPlan } from "@/features/experiments/components/StoryLessonPlan";
import { useExperimentStory } from "@/features/experiments/hooks/useExperimentStory";
import { objectiveStates } from "@/features/experiments/lib/learnerState";
import { ConcludedRaters } from "@/features/rater-assignments/components/ConcludedRaters";
import { useExperimentAssignments } from "@/features/rater-assignments/hooks/useRaterAssignments";
import { Part1Review } from "@/features/study-review/Part1Review";
import { Part2Review } from "@/features/study-review/Part2Review";
import { usePackManifest } from "@/features/study-review/usePackManifest";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import { placeLine } from "./placeLine";
import { BesideLabel, ConditionBar, PlaceSummary, StepStack } from "./StepParts";
import { LessonRecord, useLessonObjectives } from "./useLessonRecord";

const Waiting = () => <TableSkeleton label="Loading" />;

/** The lesson as the teacher set it up: where it sits in the scheme of work, and the plan. */
export function LessonStep({ experimentId }: { experimentId: string }) {
  const story = useExperimentStory(experimentId).data;
  if (!story) {
    return <Waiting />;
  }
  const { curriculum } = story;
  const place = placeLine(curriculum);
  return (
    <StepStack gap={6}>
      <PlaceSummary place={place} subtopic={curriculum?.subtopic} topic={curriculum?.topic} />
      <StoryLessonPlan plan={story.lesson_plan} />
    </StepStack>
  );
}

/** An ungrounded or partly grounded note beside the fully grounded C3, for the chosen draw. */
export function GroundingStep({ record, draw }: { draw: number; record: LessonRecord }) {
  const others: string[] = record.conditions.filter((condition) => condition !== "C3");
  const [left, setLeft] = useState<string>(others[0] ?? "C0");
  const leftNote = usePackManifest(record.noteOf(left, draw)).data;
  const c3 = usePackManifest(record.noteOf("C3", draw)).data;
  if (!leftNote || !c3) {
    return <Waiting />;
  }
  return (
    <StepStack gap={4}>
      <ConditionBar>
        <ToggleGroup
          aria-label="Condition"
          size="sm"
          spacing={1}
          value={[left]}
          onValueChange={(next) => {
            if (next[0]) {
              setLeft(next[0]);
            }
          }}
        >
          {others.map((condition) => (
            <ToggleGroupItem key={condition} value={condition}>
              {condition}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <BesideLabel>beside C3</BesideLabel>
      </ConditionBar>
      <SectionCompare
        left={leftNote}
        leftLabel={`${left} · draw ${draw}`}
        right={c3}
        rightLabel={`C3 · draw ${draw}`}
        onSurface
      />
    </StepStack>
  );
}

/** The C3 note of the chosen draw as its raters met it, objective by objective. */
export function RatedNoteStep({ record, draw }: { draw: number; record: LessonRecord }) {
  const noteId = record.noteOf("C3", draw);
  const planVersionId = record.experiment?.plan_version_id;
  if (!noteId || !planVersionId) {
    return <Waiting />;
  }
  return <Part1Review noteId={noteId} planVersionId={planVersionId} />;
}

/** The chosen learner's band on each objective, read from their marked class work. */
export function LearnerStep({ record, learnerId }: { learnerId: string; record: LessonRecord }) {
  const objectives = useLessonObjectives(record.experiment?.experiment_id);
  const focalCase = record.learners.find((learner) => learner.learner_id === learnerId);
  if (!objectives) {
    return <Waiting />;
  }
  return <LearnerStateTable objectives={objectives} states={objectiveStates(focalCase?.learner_state_snapshot)} />;
}

/** The chosen learner's P0 and P1 as the raters compared them, and their judgements. */
export function ComparedStep({ record, learnerId }: { learnerId: string; record: LessonRecord }) {
  const planVersionId = record.experiment?.plan_version_id;
  const p0 = record.learnerNote(learnerId, "P0");
  const p1 = record.learnerNote(learnerId, "P1");
  const focalCase = record.learners.find((learner) => learner.learner_id === learnerId);
  if (!planVersionId || !p0 || !p1) {
    return <Waiting />;
  }
  return (
    <Part2Review
      learnerId={learnerId}
      p0Id={p0}
      p1Id={p1}
      planVersionId={planVersionId}
      states={objectiveStates(focalCase?.learner_state_snapshot)}
    />
  );
}

/** Who rated the lesson, set by set, and the order each learner's two notes were shown in. */
export function RatersStep({ record }: { record: LessonRecord }) {
  const view = useExperimentAssignments(record.experiment?.experiment_id ?? "").data;
  if (!record.experiment || !view) {
    return <Waiting />;
  }
  return (
    <StepStack gap={10}>
      <ConcludedRaters experiment={record.experiment} view={view} />
    </StepStack>
  );
}
