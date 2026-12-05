import { Button } from "@/shared/components/ui/button";
import { OverlineSection } from "@/shared/components/ui/Overline";
import { Link } from "@/shared/router";

import type { ToMake } from "../lib/notMade";

/** The materials the lesson can have and has not, each with a button that asks the agent to make it. */
export function NotMade({
  toMake,
  onMake,
}: {
  onMake: (item: ToMake) => void;
  toMake: readonly ToMake[];
}) {
  if (toMake.length === 0) return null;
  return (
    <OverlineSection className="mt-5" label="Not made" level="h3" title="Not made">
      <ul className="flex flex-col">
        {toMake.map((item) => (
          <li
            key={item.type}
            className="flex items-center gap-3 border-t border-border py-2 first:border-t-0"
            data-not-made={item.type}
          >
            <span className="mr-auto text-sm text-foreground">{item.label}</span>
            {item.ways && (
              <Link className="text-xs text-muted-foreground hover:text-foreground" href={item.ways}>
                Import, write or reuse
              </Link>
            )}
            <Button data-testid={`make-${item.type}`} size="xs" variant="outline" onClick={() => onMake(item)}>
              + Make
            </Button>
          </li>
        ))}
      </ul>
    </OverlineSection>
  );
}
