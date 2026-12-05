import type { RefObject } from "react";

import { Button } from "@/shared/components/ui/button";

import { useTargetBox } from "../hooks/useTargetBox";
import { tipPlacement } from "../services/tipPlacement";
import { Spotlight, TipBody, TipCard, TipCount, TipFooter, TipTitle } from "./TourTipParts";

export type TipContent = {
  title: string;
  body: string;
  /** "1 of 2" and so on. */
  count: string;
  /** Under the target (for the panel) or above it (for the corner launcher). */
  place: "below" | "above";
};

type Props = {
  target: RefObject<HTMLElement | null>;
  content: TipContent;
  onDone: () => void;
}

/**
 * One step of the guided tour: everything but the target is dimmed, and a short tip sits beside it.
 * The target stays usable, and the tip follows it as the page scrolls or resizes.
 */
export function TourTip({ target, content, onDone }: Props) {
  const { title, body, count, place } = content;
  const box = useTargetBox(target);

  if (box === null) return null;
  const position = tipPlacement(box, place, { width: window.innerWidth, height: window.innerHeight });

  return (
    <>
      <Spotlight box={box} />
      <TipCard title={title} position={position}>
        <TipTitle>{title}</TipTitle>
        <TipBody>{body}</TipBody>
        <TipFooter>
          <TipCount>{count}</TipCount>
          <Button size="sm" onClick={onDone} data-testid="tour-tip-done">
            Got it
          </Button>
        </TipFooter>
      </TipCard>
    </>
  );
}
