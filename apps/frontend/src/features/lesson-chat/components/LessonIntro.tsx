import { Button } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { makeLabel, type ToMake } from "../lib/notMade";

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
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-semibold text-foreground">What should we work on?</h2>
        <p className="text-sm text-muted-foreground">Ask for a material, or a change to one.</p>
      </div>
      {toMake.length > 0 ? (
        <ul className="flex flex-wrap justify-center gap-2" aria-label="Make">
          {toMake.slice(0, SHOWN).map((item) => (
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
        </ul>
      ) : null}
      {toMake.find((item) => item.ways) ? (
        <Link
          href={toMake.find((item) => item.ways)?.ways as string}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Or import, write or reuse a plan
        </Link>
      ) : null}
    </div>
  );
}
