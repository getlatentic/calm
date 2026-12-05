import { createContext, useContext, type ReactNode } from "react";
import { SproutIcon } from "lucide-react";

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
  testId: string;
  title: string;
  /** Names the region for assistive technology when the title alone is a question. */
  label?: string;
  description?: string;
};

type DockCardBody = {
  children?: ReactNode;
  actions?: ReactNode;
};

type DockCardProps = DockCardHeading & DockCardBody;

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
      role="region"
      aria-label={regionLabel}
      aria-live="polite"
      data-testid={testId}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 animate-in fade-in duration-300 motion-reduce:animate-none",
        placementClass,
      )}
    >
      <DockHeader>
        <DockIcon>
          <SproutIcon className="size-4" />
        </DockIcon>
        <DockHeading>
          <h2 className="text-sm leading-snug font-semibold text-ink">{title}</h2>
          {hasDescription && <p className="mt-1 text-sm text-ink-2">{description}</p>}
        </DockHeading>
      </DockHeader>
      {children}
      {hasActions && <DockActions>{actions}</DockActions>}
    </section>
  );
}
