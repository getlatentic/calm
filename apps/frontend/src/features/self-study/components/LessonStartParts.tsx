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
      <h2 className="text-ink-2 text-xs font-semibold" data-enter="start" id="lesson-outline">
        What you’ll study
      </h2>
      {children}
    </section>
  );
}

export function SectionList({ children }: { children: ReactNode }) {
  return <ol className="grid gap-2.5">{children}</ol>;
}

export function SectionItem({ number, title, preview }: { number: number; preview: null | string; title: string }) {
  return (
    <li className="border-line bg-surface flex gap-3.5 rounded-xl border px-4 py-3.5" data-enter="start">
      <span
        aria-hidden
        className="bg-sunken text-ink-2 grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold"
      >
        {number}
      </span>
      <span className="grid gap-0.5">
        <span className="text-ink font-semibold">{title}</span>
        {preview && <span className="text-ink-2 text-sm">{preview}</span>}
      </span>
    </li>
  );
}

export function FocusCard({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="focus-support"
      className="bg-accent-soft grid justify-items-start gap-3 rounded-2xl border border-accent/25 p-5"
      data-enter="start"
    >
      <h2 className="text-ink flex items-center gap-2.5 font-semibold" id="focus-support">
        <span aria-hidden className="bg-surface text-accent-deep grid size-8 place-items-center rounded-full">
          <EyeIcon className="size-4" />
        </span>
        Focus support
      </h2>
      {children}
    </section>
  );
}
