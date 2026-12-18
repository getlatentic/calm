import { Button } from "@/shared/components/ui/button";

import { makeLabel, type ToMake } from "../lib/notMade";
import { IntroHeading, IntroLayout, MakeList } from "./IntroParts";

/** Most materials offered as a first step; the rest are on the board. */
const SHOWN = 4;

/** What a new chat says before anything is said: the question. */
export function LessonIntro() {
  return (
    <IntroLayout>
      <IntroHeading>What would you like to prepare?</IntroHeading>
    </IntroLayout>
  );
}

/** Under the composer: the materials to make as a first step, one chip each. */
export function LessonSuggestions({ toMake, onMake }: { onMake: (item: ToMake) => void; toMake: readonly ToMake[] }) {
  const offered = toMake.slice(0, SHOWN);
  if (offered.length === 0) {
    return null;
  }
  return (
    <IntroLayout>
      <p className="text-xs text-muted-foreground">Or start with</p>
      <MakeList>
        {offered.map((item) => (
          <li key={item.type}>
            <Button
              className="rounded-full border-transparent bg-muted/70 text-foreground/80 hover:bg-muted"
              data-testid={`intro-make-${item.type}`}
              size="sm"
              variant="secondary"
              onClick={() => onMake(item)}
            >
              {makeLabel(item.label)}
            </Button>
          </li>
        ))}
      </MakeList>
    </IntroLayout>
  );
}
