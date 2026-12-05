import { Button } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { makeLabel, type ToMake } from "../lib/notMade";
import { IntroHeading, IntroLayout, MakeList } from "./IntroParts";

/** Most materials offered as a first step; the rest are in the pane. */
const SHOWN = 4;

/** What a new chat says before anything is said: what to ask for, and the materials to make. */
export function LessonIntro({
  toMake,
  onMake,
}: {
  toMake: readonly ToMake[];
  onMake: (item: ToMake) => void;
}) {
  const ways = toMake.find((item) => item.ways)?.ways;
  const hasThingsToMake = toMake.length > 0;
  const offered = toMake.slice(0, SHOWN);
  return (
    <IntroLayout>
      <IntroHeading title="What should we work on?" hint="Ask for a material, or a change to one." />
      {hasThingsToMake && (
        <MakeList>
          {offered.map((item) => (
            <li key={item.type}>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => onMake(item)}
                data-testid={`intro-make-${item.type}`}
              >
                {makeLabel(item.label)}
              </Button>
            </li>
          ))}
        </MakeList>
      )}
      {ways && (
        <Link href={ways} className="text-xs text-muted-foreground hover:text-foreground">
          Or import, write or reuse a plan
        </Link>
      )}
    </IntroLayout>
  );
}
