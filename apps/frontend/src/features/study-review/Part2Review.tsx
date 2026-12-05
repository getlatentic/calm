import { JourneyPack } from "@/features/experiments/components/JourneyPack";
import type { ObjectiveStateRow } from "@/features/experiments/lib/learnerState";
import { ClassworkAnswers } from "@/features/study-classwork/ClassworkAnswers";
import { InstrumentDetails } from "@/features/study-ratings/InstrumentDetails";
import { ObjectiveJudgements, RaterSets } from "@/features/study-ratings/RatingParts";
import { ErrorNote, Notice } from "@/features/evaluation/components/Notice";
import { assertNever } from "@/shared/lib/assertNever";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Section } from "@/shared/components/ui/Section";

import { ObjectiveTaught } from "./ObjectiveTaught";
import { LessonObjective, sectionsFor } from "./objectives";
import { classworkSummary, comparedSummary, judgementsFor, objectiveSections, stateAside } from "./reviewView";
import {
  Fold,
  FoldList,
  LabelledBlock,
  LabelledColumn,
  ReviewLayout,
  Spaced,
  TwoColumns,
} from "./ReviewParts";
import { Part2View, usePart2Review } from "./usePart2Review";

type Ready = Extract<Part2View, { kind: "ready" }>;

/** The learner's two notes for one objective, side by side as the raters compared them. */
function TwoNotes({ objective, view }: { objective: LessonObjective; view: Ready }) {
  return (
    <TwoColumns>
      <LabelledColumn title="P0 · the class note">
        <JourneyPack manifest={{ ...view.p0, steps: sectionsFor(view.p0, objective.id) }} />
      </LabelledColumn>
      <LabelledColumn title="P1 · personalised to this learner">
        <JourneyPack manifest={{ ...view.p1, steps: sectionsFor(view.p1, objective.id) }} />
      </LabelledColumn>
    </TwoColumns>
  );
}

/** The learner's class work on one objective, folded to a line until it is wanted. */
function Classwork({ view, objectiveId }: { view: Ready; objectiveId: string }) {
  return (
    <Fold summary={classworkSummary(view.classwork, objectiveId)}>
      <ClassworkAnswers classwork={view.classwork} objectiveId={objectiveId} />
    </Fold>
  );
}

function ComparedObjective({
  objective,
  title,
  view,
}: {
  objective: LessonObjective;
  title: string;
  view: Ready;
}) {
  const state = view.states.get(objective.id);
  const misconception = state?.misconception ?? "";
  const showMisconception = Boolean(misconception);
  return (
    <Section title={title} aside={stateAside(state)}>
      <TwoColumns>
        <LabelledColumn title="Taught in the lesson">
          <ObjectiveTaught objective={objective} note={view.note} />
        </LabelledColumn>
        <LabelledColumn title="Class work">
          {showMisconception && <Notice>{misconception}</Notice>}
          <Classwork view={view} objectiveId={objective.id} />
        </LabelledColumn>
      </TwoColumns>
      <Spaced>
        <TwoNotes objective={objective} view={view} />
      </Spaced>
      <LabelledBlock title="Comparison">
        <ObjectiveJudgements
          judgements={judgementsFor(view.ratings.judgements, objective.id)}
          criteria={view.criteria}
          names={view.names}
        />
      </LabelledBlock>
    </Section>
  );
}

function NotCompared({ view }: { view: Ready }) {
  if (view.others.length === 0) return null;
  return (
    <Section title="Not compared" aside="No marked class work">
      <FoldList>
        {view.others.map((objective) => (
          <Fold key={objective.id} summary={objective.text} tone="strong">
            <TwoNotes objective={objective} view={view} />
          </Fold>
        ))}
      </FoldList>
    </Section>
  );
}

/**
 * A Part 2 comparison as its raters met it. Only the objectives the learner has marked class work
 * for were compared; each is taken in turn with what the teacher taught, the learner's class
 * work on it, the two notes side by side, and every rater's judgement. The objectives without
 * class work follow, folded, for context.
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
  const view = usePart2Review({ planVersionId, learnerId, p0Id, p1Id }, states);
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "failed":
      return <ErrorNote>Couldn&apos;t load this comparison.</ErrorNote>;
    case "ready":
      return (
        <ReviewLayout>
          <Section
            title="Rated by"
            aside={comparedSummary(view.compared.length, view.total)}
          >
            <RaterSets documents={view.ratings.documents} />
            <InstrumentDetails criteria={view.criteria} instrument={view.instrument} comparative />
          </Section>
          {objectiveSections(view.compared).map(({ objective, title }) => (
            <ComparedObjective key={objective.id} objective={objective} title={title} view={view} />
          ))}
          <NotCompared view={view} />
        </ReviewLayout>
      );
    default:
      return assertNever(view);
  }
}
