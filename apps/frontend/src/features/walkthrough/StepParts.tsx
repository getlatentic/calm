import type { ReactNode } from "react";

const GAPS = { 4: "space-y-4", 6: "space-y-6", 8: "space-y-8", 10: "space-y-10" } as const;

export function StepStack({ gap, children }: { children: ReactNode; gap: keyof typeof GAPS }) {
  return <div className={GAPS[gap]}>{children}</div>;
}

export function MutedNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function ScriptLayout({ children }: { children: ReactNode }) {
  return <div className="grid gap-8 xl:grid-cols-2">{children}</div>;
}

export function CleaningList({ children }: { children: ReactNode }) {
  return <ol className="divide-y divide-border border-y border-border">{children}</ol>;
}

export function CleaningRow({ what, children }: { children: ReactNode; what: string }) {
  return (
    <li className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <p className="text-sm font-medium text-foreground">{what}</p>
      <div className="space-y-1">{children}</div>
    </li>
  );
}

export function PlaceSummary({
  place,
  topic,
  subtopic,
}: {
  place: string;
  subtopic: null | string | undefined;
  topic: null | string | undefined;
}) {
  return (
    <div className="space-y-1 text-sm">
      <p className="text-muted-foreground">{place}</p>
      <p className="text-foreground">
        <span className="text-muted-foreground">{topic} › </span>
        <span className="font-medium">{subtopic}</span>
      </p>
    </div>
  );
}

export function ConditionBar({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-3 text-sm">{children}</div>;
}

export function BesideLabel({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

export function ScopeList({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-6 sm:grid-cols-5">{children}</dl>;
}

export function ScopeItem({ label, count }: { count: number; label: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold text-foreground tabular-nums">{count}</dd>
    </div>
  );
}

export function PartList({ children }: { children: ReactNode }) {
  return <dl className="space-y-3 text-sm">{children}</dl>;
}

export function PartRow({ part, what }: { part: string; what: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[8rem_1fr]">
      <dt className="font-medium text-foreground">{part}</dt>
      <dd className="text-muted-foreground">{what}</dd>
    </div>
  );
}

export function LimitsSection({ limits }: { limits: readonly string[] }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold text-foreground">Limits</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {limits.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
      </ul>
    </section>
  );
}

export function PickerColumn({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-4 lg:block lg:space-y-4">{children}</div>;
}
