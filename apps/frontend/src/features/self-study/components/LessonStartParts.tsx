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
      <h2 id="lesson-outline" className="text-xs font-semibold text-ink-2" data-enter="start">
        What you’ll study
      </h2>
      {children}
    </section>
  );
}

export function SectionList({ children }: { children: ReactNode }) {
  return <ol className="grid gap-2.5">{children}</ol>;
}

export function SectionItem({ number, title, preview }: { number: number; title: string; preview: string | null }) {
  return (
    <li className="flex gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5" data-enter="start">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-sm font-semibold text-ink-2" aria-hidden>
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
      <h2 id="focus-support" className="flex items-center gap-2.5 font-semibold text-ink">
        <span className="grid size-8 place-items-center rounded-full bg-surface text-accent-deep" aria-hidden>
          <EyeIcon className="size-4" />
        </span>
        Focus support
      </h2>
      {children}
    </section>
  );
}
