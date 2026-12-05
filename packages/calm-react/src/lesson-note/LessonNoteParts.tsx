import type { ReactNode } from "react";

export function StepActivities({ children }: { children: ReactNode }) {
  return <ul className="space-y-1 border-l-2 border-border pl-3 text-sm italic text-muted-foreground">{children}</ul>;
}

export function Activity({ who, children }: { who: string; children: ReactNode }) {
  return (
    <li>
      <span className="font-semibold not-italic">{who}: </span>
      {children}
    </li>
  );
}

export function SwitchGroup({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex rounded-full border border-border p-0.5" role="group" aria-label="Note layout">
      {children}
    </div>
  );
}

export function SwitchButton({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: ReactNode }) {
  const tone = selected ? "bg-primary text-card" : "text-muted-foreground";
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`rounded-full px-3 py-1 text-xs font-semibold ${tone}`}
    >
      {children}
    </button>
  );
}

export function PagedNote({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-3">{children}</div>;
}

export function SwitchBar({ children }: { children: ReactNode }) {
  return <div className="shrink-0">{children}</div>;
}

export function StepCard({ children }: { children: ReactNode }) {
  return <article className="flex min-h-0 flex-1 flex-col rounded-2xl border border-border bg-white p-4">{children}</article>;
}

export function StepBody({ children }: { children: ReactNode }) {
  return (
    <div className="relative mt-3 max-h-[70dvh] space-y-3 overflow-y-auto overscroll-contain pr-2 md:max-h-none md:min-h-0 md:flex-1">{children}</div>
  );
}

export function NoteColumn({ children }: { children: ReactNode }) {
  return <div className="space-y-3">{children}</div>;
}
