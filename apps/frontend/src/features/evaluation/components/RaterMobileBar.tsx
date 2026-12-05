import { Link } from "@/shared/router";

import { Button, buttonVariants } from "@/shared/components/ui/button";

import type { EvaluationHypothesis } from "../types";
import { BAR_CLASS, laneLabel } from "./raterShell";

/** The top bar below the desktop breakpoint: the menu, the lane and the way back to the queue. */
export function RaterMobileBar({
  hypothesis,
  backHref,
  isDrawerOpen,
  onOpenDrawer,
}: {
  hypothesis: EvaluationHypothesis;
  backHref: string;
  isDrawerOpen: boolean;
  onOpenDrawer: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3 backdrop-blur min-[1200px]:hidden">
      <Button
        aria-expanded={isDrawerOpen}
        className={BAR_CLASS}
        onClick={onOpenDrawer}
        variant="outline"
      >
        Menu
      </Button>
      <span className="text-sm font-semibold text-muted-foreground">{laneLabel[hypothesis]}</span>
      <Link className={buttonVariants({ variant: "outline", className: BAR_CLASS })} href={backHref}>
        Queue
      </Link>
    </div>
  );
}
