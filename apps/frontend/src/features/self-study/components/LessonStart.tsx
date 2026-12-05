import type { ReviewNoteSection } from "@calm/react";

import { Button } from "@/shared/components/ui/button";
import { lessonOutline } from "@/features/self-study/services/lessonOutline";

import { FocusCard, OutlineSection, SectionItem, SectionList, StartLayout } from "./LessonStartParts";
import { HintText } from "./Text";

/**
 * Before the lesson starts: what it covers, one section per row, and below it focus support with
 * the one button that starts. The sections themselves open after Start.
 */
export function LessonStart({ steps, onStart }: { steps: readonly ReviewNoteSection[]; onStart: () => void }) {
  return (
    <StartLayout>
      <OutlineSection>
        <SectionList>
          {lessonOutline(steps).map((item) => (
            <SectionItem key={item.id} number={item.number} title={item.title} preview={item.preview} />
          ))}
        </SectionList>
      </OutlineSection>
      <FocusCard>
        <HintText>Stay focused while you study. Turn on eye tracking, and if you look away from the lesson for a while, you’ll get a check-in.</HintText>
        <Button onClick={onStart} data-testid="start-lesson">
          Start the lesson
        </Button>
      </FocusCard>
    </StartLayout>
  );
}
