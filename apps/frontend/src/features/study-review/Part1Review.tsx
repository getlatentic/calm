import { ErrorNote } from "@/features/evaluation/components/Notice";
import { JourneyPack } from "@/features/experiments/components/JourneyPack";
import { InstrumentDetails } from "@/features/study-ratings/InstrumentDetails";
import { ObjectiveScores, RaterSets } from "@/features/study-ratings/RatingParts";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Section } from "@/shared/components/ui/Section";
import { assertNever } from "@/shared/lib/assertNever";

import { sectionsFor } from "./objectives";
import { ObjectiveTaught } from "./ObjectiveTaught";
import { Fold, LabelledBlock, LabelledColumn, ReviewLayout, TwoColumns } from "./ReviewParts";
import { objectiveSections, scoresFor } from "./reviewView";
import { usePart1Review } from "./usePart1Review";

/**
 * A Part 1 revision note as its raters met it: objective by objective, what the teacher taught
 * beside the part of the note that addresses it, then every rater's scores for that objective.
 * There was no overall score for the whole note.
 */
export function Part1Review({ planVersionId, noteId }: { noteId: string; planVersionId: string; }) {
  const view = usePart1Review(planVersionId, noteId);
  switch (view.kind) {
    case "failed":
      return <ErrorNote>Couldn&apos;t load this note and its ratings.</ErrorNote>;
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "ready":
      return (
        <ReviewLayout>
          <Section title="Rated by">
            <RaterSets documents={view.ratings.documents} />
            <InstrumentDetails comparative={false} criteria={view.criteria} instrument={view.instrument} />
          </Section>
          {objectiveSections(view.objectives).map(({ objective, title }) => (
            <Section key={objective.id} title={title}>
              <TwoColumns>
                <LabelledColumn title="Taught in the lesson">
                  <ObjectiveTaught note={view.note} objective={objective} />
                </LabelledColumn>
                <LabelledColumn title="Revision note">
                  <JourneyPack
                    manifest={{ ...view.manifest, steps: sectionsFor(view.manifest, objective.id) }}
                  />
                </LabelledColumn>
              </TwoColumns>
              <LabelledBlock title="Scores">
                <ObjectiveScores
                  criteria={view.criteria}
                  names={view.names}
                  scores={scoresFor(view.ratings.scores, objective.id)}
                />
              </LabelledBlock>
            </Section>
          ))}
          <Fold summary="The whole revision note, straight through">
            <JourneyPack manifest={view.manifest} />
          </Fold>
        </ReviewLayout>
      );
    default:
      return assertNever(view);
  }
}
