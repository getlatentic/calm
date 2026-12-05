import type { ReactNode } from "react";

/** What the learner said, on the right. */
export function YouSaid({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl bg-accent-bright px-3.5 py-2 text-sm text-white">{children}</p>
    </div>
  );
}

/** What the agent said: plain text, no bubble, as in the teacher's chat. */
export function AgentSaid({ children }: { children: ReactNode }) {
  return <div className="text-sm leading-relaxed text-ink">{children}</div>;
}

/** Suggestions the learner can pick instead of typing. */
export function Suggestions({ items, onPick }: { items: { id: string; label: string }[]; onPick: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onPick(item.id)}
          className="rounded-full border border-line-2 bg-surface px-3 py-1.5 text-[13px] text-ink transition-colors hover:border-accent focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** One thing said in the chat, with whatever follows it kept close. */
export function Exchange({ children }: { children: ReactNode }) {
  return <div className="grid gap-2">{children}</div>;
}

/** One entry of the timeline, spaced from the next. */
export function TimelineItem({ children }: { children: ReactNode }) {
  return <div className="grid gap-3.5">{children}</div>;
}

/** An answer's formatted text. */
export function Prose({ children }: { children: ReactNode }) {
  return <div className="prose prose-sm max-w-none text-ink">{children}</div>;
}
