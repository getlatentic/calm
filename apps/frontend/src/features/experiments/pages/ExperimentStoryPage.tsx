import { JourneySlides } from "../components/JourneySlides";
import { TabPage } from "./parts/Layout";
import { LearnerPicker, storySlides } from "./parts/StorySlides";
import { useStoryJourney } from "./useStoryJourney";

/**
 * The Experiment Story: one learner's way through the experiment, a step at a time —
 * scheme of work, lesson plan, the learner's evidence (their marked class work, or the
 * exit diagnostic), how they stood on each objective, the class note beside their
 * personalised note, and the ratings — each rendered from the real artefacts.
 */
export default function ExperimentStoryPage({ experimentId }: { experimentId: string }) {
  const journey = useStoryJourney(experimentId);

  return (
    <TabPage>
      <JourneySlides slides={storySlides(journey)} controls={<LearnerPicker journey={journey} />} />
    </TabPage>
  );
}
