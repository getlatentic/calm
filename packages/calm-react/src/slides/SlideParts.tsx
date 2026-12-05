import type { ReactNode } from "react";

export function CoverCard({ children }: { children: ReactNode }) {
  return (
    <article className="relative flex max-h-[60dvh] flex-col justify-center gap-6 overflow-y-auto overscroll-contain rounded-2xl bg-primary p-10 text-white md:max-h-none md:min-h-0 md:flex-1">
      {children}
    </article>
  );
}

export function CoverTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-5xl leading-tight font-semibold [&_p]:inline">{children}</h2>;
}

export function CoverPoint({ children }: { children: ReactNode }) {
  return <p className="text-2xl text-white/85">{children}</p>;
}

export function CoverObjectives({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-2 border-t border-white/30 pt-5 text-xl text-white">
      {items.map((item, at) => (
        <li key={at}>{item}</li>
      ))}
    </ul>
  );
}

export function SlideCard({ children }: { children: ReactNode }) {
  return (
    <article className="relative max-h-[60dvh] overflow-y-auto overscroll-contain rounded-2xl border border-l-[14px] border-border border-l-primary bg-white p-10 md:max-h-none md:min-h-0 md:flex-1">
      {children}
    </article>
  );
}

export function SlideTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-3xl font-semibold text-foreground [&_p]:inline">{children}</h2>;
}

export function PointList({ children }: { children: ReactNode }) {
  return <ul className="mt-6 space-y-4">{children}</ul>;
}

export function PointItem({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3 text-2xl text-foreground">
      <span aria-hidden className="text-primary">
        •
      </span>
      <div className="prose prose-xl max-w-none">{children}</div>
    </li>
  );
}

export function DeckColumn({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-3">{children}</div>;
}

export function SpeakerNotes({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Speaker notes"
      className="max-h-36 shrink-0 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-4"
    >
      <p className="text-[11px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">Speaker notes</p>
      <div className="prose prose-sm mt-1 max-w-none text-muted-foreground">{children}</div>
    </section>
  );
}
