import type { ReactNode } from "react";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { PacketLane } from "./packetLane";

import { railPositionLabel } from "../services/queuePosition";
import { laneBadge } from "./raterShell";

const ICON_CLASS =
  "size-11 rounded-2xl border-border bg-white text-lg font-semibold hover:border-primary hover:bg-white";

const ICON_BUTTON = { className: ICON_CLASS, size: "icon", variant: "outline" } as const;

/** The narrow desktop rail: the drawer toggle, the way back, the lane and the packet's place in the queue. */
export function RaterIconRail({
  lane,
  drawer,
}: {
  drawer: { isOpen: boolean; toggle: () => void };
  lane: PacketLane;
}): ReactNode {
  const { hypothesis, packetPosition, queueLength, backHref } = lane;
  const { isOpen: isDrawerOpen, toggle: onToggleDrawer } = drawer;
  const toggleLabel = isDrawerOpen ? "Close revision-note details" : "Open revision-note details";
  const positionLabel = railPositionLabel(packetPosition, queueLength);
  return (
    <div className="flex w-16 shrink-0 flex-col items-center justify-between border-r border-border bg-card py-4 backdrop-blur">
      <div className="flex flex-col items-center gap-3">
        <Button aria-expanded={isDrawerOpen} aria-label={toggleLabel} onClick={onToggleDrawer} {...ICON_BUTTON}>
          ≡
        </Button>
        <Link
          className={buttonVariants({ variant: "outline", size: "icon", className: ICON_CLASS })}
          href={backHref}
        >
          ←
        </Link>
      </div>

      <div className="space-y-2 text-center">
        <span className="inline-flex rounded-none border border-border bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {laneBadge[hypothesis]}
        </span>
        {positionLabel && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {positionLabel}
          </p>
        )}
      </div>
    </div>
  );
}
