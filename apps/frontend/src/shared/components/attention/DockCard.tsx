import { SproutIcon } from "lucide-react";
import { createContext, type ReactNode, useContext } from "react";

import { cn } from "@/shared/lib/utils";

import { DockActions, DockHeader, DockHeading, DockIcon } from "./AttentionParts";

/** Where the agent's prompts appear: a corner dock over a page, or inline in a chat column. */
export type PromptPlacement = "dock" | "inline";

/** Set once by whoever lays the prompts out; every card reads it. */
export const PromptPlacementContext = createContext<PromptPlacement>("dock");

const PLACEMENT_CLASS: Record<PromptPlacement, string> = {
  dock: "fixed right-4 bottom-4 z-40 w-[24rem] max-w-[calc(100%-2rem)] shadow-xl ring-1 ring-ink/5 slide-in-from-bottom-4",
  inline: "w-full",
};

type DockCardHeading = {
  description?: string;
  /** Names the region for assistive technology when the title alone is a question. */
  label?: string;
  testId: string;
  title: string;
};

type DockCardBody = {
  actions?: ReactNode;
  children?: ReactNode;
};

type DockCardProps = DockCardBody & DockCardHeading;

/**
 * Where the agent speaks to the learner while they read: in a corner dock, or inline in a chat
 * column. Either way it takes nothing from the note: no backdrop, no focus taken, no blur. The
 * prompt is announced politely and waits until the learner answers it.
 */
export function DockCard({ testId, title, label, description, children, actions }: DockCardProps) {
  const placement = useContext(PromptPlacementContext);
  const placementClass = PLACEMENT_CLASS[placement];
  const regionLabel = label ?? title;
  const hasDescription = description !== undefined;
  const hasActions = actions !== undefined;
  return (
    <section
      aria-label={regionLabel}
      aria-live="polite"
      className={cn(
        "border-line bg-surface flex animate-in flex-col gap-3 rounded-2xl border p-4 duration-300 fade-in motion-reduce:animate-none",
        placementClass,
      )}
      data-testid={testId}
    >
      <DockHeader>
        <DockIcon>
          <SproutIcon className="size-4" />
        </DockIcon>
        <DockHeading>
          <h2 className="text-ink text-sm leading-snug font-semibold">{title}</h2>
          {hasDescription && <p className="text-ink-2 mt-1 text-sm">{description}</p>}
        </DockHeading>
      </DockHeader>
      {children}
      {hasActions && <DockActions>{actions}</DockActions>}
    </section>
  );
}
