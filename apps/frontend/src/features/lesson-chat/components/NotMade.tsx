import { Button } from "@/shared/components/ui/button";
import { OverlineSection } from "@/shared/components/ui/Overline";
import { Link } from "@/shared/router";

import type { ToMake } from "../lib/notMade";

/** The materials the lesson can have and has not, each with a button that asks the agent to make it. */
export function NotMade({
  toMake,
  onMake,
}: {
  toMake: readonly ToMake[];
  onMake: (item: ToMake) => void;
}) {
  if (toMake.length === 0) return null;
  return (
    <OverlineSection label="Not made" title="Not made" level="h3" className="mt-5">
      <ul className="flex flex-col">
        {toMake.map((item) => (
          <li
            key={item.type}
            className="flex items-center gap-3 border-t border-border py-2 first:border-t-0"
            data-not-made={item.type}
          >
            <span className="mr-auto text-sm text-foreground">{item.label}</span>
            {item.ways && (
              <Link href={item.ways} className="text-xs text-muted-foreground hover:text-foreground">
                Import, write or reuse
              </Link>
            )}
            <Button size="xs" variant="outline" onClick={() => onMake(item)} data-testid={`make-${item.type}`}>
              + Make
            </Button>
          </li>
        ))}
      </ul>
    </OverlineSection>
  );
}
