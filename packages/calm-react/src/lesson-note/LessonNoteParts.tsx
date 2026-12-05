import type { ReactNode } from "react";

export function StepActivities({ children }: { children: ReactNode }) {
  return <ul className="space-y-1 border-l-2 border-border pl-3 text-sm text-muted-foreground italic">{children}</ul>;
}

export function Activity({ who, children }: { children: ReactNode; who: string }) {
  return (
    <li>
      <span className="font-semibold not-italic">{who}: </span>
      {children}
    </li>
  );
}

export function SwitchGroup({ children }: { children: ReactNode }) {
  return (
    <div aria-label="Note layout" className="inline-flex rounded-full border border-border p-0.5" role="group">
      {children}
    </div>
  );
}

export function SwitchButton({
  selected,
  onSelect,
  children,
}: {
  children: ReactNode;
  onSelect: () => void;
  selected: boolean;
}) {
  const tone = selected ? "bg-primary text-card" : "text-muted-foreground";
  return (
    <button
      aria-pressed={selected}
      className={`rounded-full px-3 py-1 text-xs font-semibold ${tone}`}
      type="button"
      onClick={onSelect}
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
  return (
    <article className="flex min-h-0 flex-1 flex-col rounded-2xl border border-border bg-white p-4">{children}</article>
  );
}

export function StepBody({ children }: { children: ReactNode }) {
  return (
    <div className="relative mt-3 max-h-[70dvh] space-y-3 overflow-y-auto overscroll-contain pr-2 md:max-h-none md:min-h-0 md:flex-1">
      {children}
    </div>
  );
}

export function NoteColumn({ children }: { children: ReactNode }) {
  return <div className="space-y-3">{children}</div>;
}
