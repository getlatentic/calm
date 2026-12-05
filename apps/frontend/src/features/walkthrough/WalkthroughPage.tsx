import { JourneySlides } from "@/features/experiments/components/JourneySlides";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { indexToStep, stepToIndex } from "./stepIndex";
import { useWalkthroughExample, type WalkthroughExample } from "./useWalkthroughExample";
import { WalkthroughControls } from "./WalkthroughControls";
import { walkthroughSlides } from "./walkthroughSlides";

function WalkthroughSlides({ example }: { example: WalkthroughExample }) {
  const index = stepToIndex(example.step);
  const showStepAt = (next: number) => example.update({ step: indexToStep(next) });
  return (
    <JourneySlides
      controls={<WalkthroughControls example={example} />}
      index={index}
      slides={walkthroughSlides(example)}
      onIndexChange={showStepAt}
    />
  );
}

/**
 * The study walked through for an audience, a step at a time, on an example that can be
 * switched at any point: the lesson, the draw and the learner are chosen beside the steps, and
 * every step redraws on the new example while the walk stays where it is.
 */
export default function WalkthroughPage({ investigationId }: { investigationId: string }) {
  const example = useWalkthroughExample(investigationId);

  switch (example.kind) {
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "ready":
      return <WalkthroughSlides example={example} />;
    default:
      return assertNever(example);
  }
}
