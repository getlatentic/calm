import type { ReactNode } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { EvaluationHypothesis } from "../types";

import { revisionNoteLabel } from "../services/queuePosition";
import { BAR_CLASS, laneLabel } from "./raterShell";

const WIDE_LINK_CLASS = `${BAR_CLASS} w-full hover:border-primary`;

/** What the drawer holds: where the packet sits in the queue, the lane's details, and the way back. */
export function RaterDrawerContents({
  hypothesis,
  packetCode,
  packetPosition,
  queueLength,
  backHref,
  onLeave,
  fillHeight = false,
  children,
}: {
  backHref: string;
  children: ReactNode;
  fillHeight?: boolean;
  hypothesis: EvaluationHypothesis;
  onLeave?: () => void;
  packetCode: string;
  packetPosition: null | number;
  queueLength: number;
}) {
  const positionLabel = revisionNoteLabel(packetPosition, queueLength);
  const bodyClass = fillHeight ? "flex-1 py-5" : "py-5";
  return (
    <>
      <header className="space-y-2 border-b border-border pb-4">
        <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
          {laneLabel[hypothesis]}
        </p>
        {positionLabel && <p className="text-sm font-semibold text-foreground">{positionLabel}</p>}
        <p className="text-sm text-muted-foreground">{packetCode}</p>
      </header>

      <div className={bodyClass}>{children}</div>

      <footer className="space-y-3 border-t border-border pt-4">
        <Link
          className={buttonVariants({ variant: "outline", className: WIDE_LINK_CLASS })}
          href={backHref}
          onClick={onLeave}
        >
          Back to queue
        </Link>
      </footer>
    </>
  );
}
