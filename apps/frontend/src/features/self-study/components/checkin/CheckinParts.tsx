import type { ReactNode } from "react";

export function Question({ children }: { children: ReactNode }) {
  return <p className="text-ink text-[15px] font-semibold">{children}</p>;
}

export function OfferText({ title, children }: { children: ReactNode; title: string }) {
  return (
    <div className="grid gap-1">
      <Question>{title}</Question>
      <p className="text-ink-2 text-sm">{children}</p>
    </div>
  );
}

export function BodyText({ children }: { children: ReactNode }) {
  return <p className="text-ink text-sm">{children}</p>;
}

export function AnswerList({ columns, children }: { children: ReactNode; columns?: 3 }) {
  const layout = columns === 3 ? "grid grid-cols-3 gap-1.5" : "grid gap-1.5";
  return <div className={layout}>{children}</div>;
}

export function ButtonRow({ children }: { children: ReactNode }) {
  return <div className="flex gap-2">{children}</div>;
}

export function SkipButton({ onClick, children }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      className="text-ink-2 hover:text-ink justify-self-start text-xs underline underline-offset-2"
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function FrameHeader({ label, meta }: { label: string; meta: string | undefined }) {
  const hasMeta = meta !== undefined;
  return (
    <header className="flex items-center gap-2 text-xs">
      <span aria-hidden className="size-1.5 rounded-full bg-accent" />
      <span className="text-accent-deep font-semibold tracking-wide uppercase">{label}</span>
      {hasMeta && <span className="text-ink-2 ml-auto">{meta}</span>}
    </header>
  );
}

export function AnswerSummary({ rows }: { rows: readonly [string, string][] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
      {rows.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-ink-2">{term}</dt>
          <dd className="text-ink font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
