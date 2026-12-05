import type { ReactNode } from "react";

import { EyeIcon } from "lucide-react";

export function StartLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-5" data-testid="lesson-start">
      {children}
    </div>
  );
}

export function OutlineSection({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="lesson-outline" className="grid gap-2.5">
      <h2 className="text-xs font-semibold text-ink-2" data-enter="start" id="lesson-outline">
        What you’ll study
      </h2>
      {children}
    </section>
  );
}

export function SectionList({ children }: { children: ReactNode }) {
  return <ol className="grid gap-2.5">{children}</ol>;
}

export function SectionItem({ number, title, preview }: { number: number; preview: null | string; title: string; }) {
  return (
    <li className="flex gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5" data-enter="start">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold text-ink-2">
        {number}
      </span>
      <span className="grid gap-0.5">
        <span className="font-semibold text-ink">{title}</span>
        {preview && <span className="text-sm text-ink-2">{preview}</span>}
      </span>
    </li>
  );
}

export function FocusCard({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="focus-support" className="grid justify-items-start gap-3 rounded-2xl border border-accent/25 bg-accent-soft p-5" data-enter="start">
      <h2 className="flex items-center gap-2.5 font-semibold text-ink" id="focus-support">
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-surface text-accent-deep">
          <EyeIcon className="size-4" />
        </span>
        Focus support
      </h2>
      {children}
    </section>
  );
}
