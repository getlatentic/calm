import type { ReactNode } from "react";
import { SproutIcon } from "lucide-react";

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
 * Where the agent speaks to the learner while they read. It sits in the corner and takes nothing
 * from the note: no backdrop, no focus taken, no blur. The prompt is announced politely and waits
 * until the learner answers it.
 */
export function DockCard({ testId, title, label, description, children, actions }: Props) {
  return (
    <section
      role="region"
      aria-label={label ?? title}
      aria-live="polite"
      data-testid={testId}
      className="fixed right-4 bottom-4 z-40 flex w-[24rem] max-w-[calc(100%-2rem)] flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-xl ring-1 ring-ink/5 animate-in fade-in slide-in-from-bottom-4 duration-300 motion-reduce:animate-none"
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
