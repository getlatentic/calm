import { createContext, useContext, type ReactNode } from "react";
import { SproutIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";

/** Where the agent's prompts appear: a corner dock over a page, or inline in a chat column. */
export type PromptPlacement = "dock" | "inline";

/** Set once by whoever lays the prompts out; every card reads it. */
export const PromptPlacementContext = createContext<PromptPlacement>("dock");

interface Props {
  testId: string;
  title: string;
  /** Names the region for assistive technology when the title alone is a question. */
  label?: string;
  description?: string;
  children?: ReactNode;
  actions?: ReactNode;
}

/**
 * Where the agent speaks to the learner while they read: in a corner dock, or inline in a chat
 * column. Either way it takes nothing from the note: no backdrop, no focus taken, no blur. The
 * prompt is announced politely and waits until the learner answers it.
 */
export function DockCard({ testId, title, label, description, children, actions }: Props) {
  const placement = useContext(PromptPlacementContext);
  return (
    <section
      role="region"
      aria-label={label ?? title}
      aria-live="polite"
      data-testid={testId}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 animate-in fade-in duration-300 motion-reduce:animate-none",
        placement === "dock" ? "fixed right-4 bottom-4 z-40 w-[24rem] max-w-[calc(100%-2rem)] shadow-xl ring-1 ring-ink/5 slide-in-from-bottom-4" : "w-full",
      )}
    >
      <header className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-deep" aria-hidden>
          <SproutIcon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm leading-snug font-semibold text-ink">{title}</h2>
          {description !== undefined ? <p className="mt-1 text-sm text-ink-2">{description}</p> : null}
        </div>
      </header>
      {children}
      {actions !== undefined ? <div className="flex flex-wrap justify-end gap-2">{actions}</div> : null}
    </section>
  );
}
