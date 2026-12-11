import { Button } from "@/shared/components/ui/button";

import { makeLabel, type ToMake } from "../lib/notMade";
import { IntroHeading, IntroLayout, MakeList } from "./IntroParts";

/** Most materials offered as a first step; the rest are on the board. */
const SHOWN = 4;

/** What a new chat says before anything is said: the question, and the materials to make. */
export function LessonIntro({ toMake, onMake }: { onMake: (item: ToMake) => void; toMake: readonly ToMake[] }) {
  const hasThingsToMake = toMake.length > 0;
  const offered = toMake.slice(0, SHOWN);
  return (
    <IntroLayout>
      <IntroHeading>What would you like to prepare?</IntroHeading>
      {hasThingsToMake && (
        <MakeList>
          {offered.map((item) => (
            <li key={item.type}>
              <Button
                className="rounded-full"
                data-testid={`intro-make-${item.type}`}
                size="sm"
                variant="outline"
                onClick={() => onMake(item)}
              >
                {makeLabel(item.label)}
              </Button>
            </li>
          ))}
        </MakeList>
      )}
    </IntroLayout>
  );
}
