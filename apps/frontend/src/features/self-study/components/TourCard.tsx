import type { Topic } from "@/features/self-study/api/selfStudy";

import { tourOptionsView, type TourOptionsView } from "@/features/self-study/services/tourOptions";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import { ErrorText } from "./Text";
import {
  LessonOption,
  LessonOptions,
  LessonOptionSkeleton,
  TourBackdrop,
  TourDialog,
  TourEyebrow,
  TourIntro,
  TourSubheading,
  TourTitle,
} from "./TourCardParts";

type Props = {
  offer: {
    failed: boolean;
    loading: boolean;
    /** The lesson being opened, while it opens. */
    opening: null | string;
    /** The lessons to start from; the first three are offered. */
    topics: readonly Topic[];
  };
  onPick: (planVersionId: string) => void;
  onSkip: () => void;
};

const OFFERED = 3;

function OfferedLessons({ view, onPick }: { onPick: (planVersionId: string) => void; view: TourOptionsView }) {
  switch (view.kind) {
    case "loading":
      return Array.from({ length: view.count }, (_, index) => <LessonOptionSkeleton key={index} />);
    case "topics":
      return view.options.map(({ id, ...shown }) => <LessonOption key={id} {...shown} onPick={() => onPick(id)} />);
    default:
      return assertNever(view);
  }
}

/**
 * The guided tour, the first thing on /try: the page behind is blurred, CALM says what it is in
 * one line, and picking a lesson is the start. Skip leaves the page as it is.
 */
export function TourCard({ offer, onPick, onSkip }: Props) {
  const { topics, loading, opening, failed } = offer;
  const options = tourOptionsView(topics, loading, opening, OFFERED);
  return (
    <TourBackdrop>
      <TourDialog>
        <TourEyebrow>Research preview · Guided tour · 2 minutes</TourEyebrow>
        <TourTitle>CALM is a personalised learning tool which also tracks your focus.</TourTitle>
        <TourIntro>
          It uses your live camera to track where on the lesson you’re looking. So when you gaze elsewhere for some
          time, you get a check-in.
        </TourIntro>
        <TourSubheading>Pick a lesson to start</TourSubheading>
        <LessonOptions>
          <OfferedLessons view={options} onPick={onPick} />
        </LessonOptions>
        {failed && <ErrorText>That lesson couldn’t be opened just now. Please try again.</ErrorText>}
        <Button
          className="justify-self-start px-0 hover:bg-transparent"
          data-testid="tour-skip"
          variant="ghost"
          onClick={onSkip}
        >
          Skip, I’ll look around
        </Button>
      </TourDialog>
    </TourBackdrop>
  );
}
