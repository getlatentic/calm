import type { ReactNode } from "react";

export function DetailsLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-8">{children}</div>;
}

const SECTION_GAP: Record<3 | 4, string> = { 3: "flex flex-col gap-3", 4: "flex flex-col gap-4" };

export function LabelledSection({
  label,
  gap,
  children,
}: {
  children: ReactNode;
  gap: 3 | 4;
  label: string;
}) {
  return (
    <section aria-label={label} className={SECTION_GAP[gap]}>
      {children}
    </section>
  );
}

export function SectionHeader({ children }: { children: ReactNode }) {
  return <header className="flex items-center justify-between gap-3">{children}</header>;
}

const TITLE_WEIGHT = { bold: "text-sm font-semibold text-foreground", regular: "text-sm font-medium text-foreground" };

export function SectionTitle({ children, bold }: { bold?: boolean; children: ReactNode; }) {
  const className = TITLE_WEIGHT[bold ? "bold" : "regular"];
  return <h2 className={className}>{children}</h2>;
}

export function RecordList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-8 gap-y-3 rounded-lg border p-4 text-sm">
      {children}
    </dl>
  );
}

export function RecordItem({ term, children }: { children: ReactNode; term: string; }) {
  return (
    <div className="contents">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  );
}

export function SmallHint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function HeaderText({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-1">{children}</div>;
}

export function LearnerName({ children }: { children: ReactNode }) {
  return <h1 className="truncate text-2xl font-semibold text-foreground">{children}</h1>;
}

export function LearnerMeta({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{children}</div>;
}

export function CardsLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-8">{children}</div>;
}

export function CardsHeader({ children }: { children: ReactNode }) {
  return <header className="flex items-start justify-between gap-4 print:hidden">{children}</header>;
}

export function CardsTitle({ title, subtitle }: { subtitle: string; title: string; }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2">{children}</div>;
}

export function SignInCard({ children }: { children: ReactNode }) {
  return (
    <article className="flex break-inside-avoid flex-col gap-2 border border-dashed border-input bg-card p-4">
      {children}
    </article>
  );
}

export function SignInName({ children }: { children: ReactNode }) {
  return <p className="text-sm font-semibold text-foreground">{children}</p>;
}

export function SignInFacts({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">{children}</dl>;
}

export function SignInFact({ term, children }: { children: ReactNode; term: string; }) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="font-mono text-foreground">{children}</dd>
    </>
  );
}

export function PageStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-6">{children}</div>;
}

export function OverviewLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
}

export function HelpAndChart({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">{children}</div>;
}

export function ScoreBars({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <ol aria-label={label} className="flex h-36 items-end gap-3 border-b pb-1">
      {children}
    </ol>
  );
}

export function ScoreBarItem({ children }: { children: ReactNode }) {
  return <li className="flex h-full flex-1 flex-col items-center justify-end gap-1">{children}</li>;
}

export function BarValue({ children }: { children: ReactNode }) {
  return <span className="text-xs tabular-nums text-muted-foreground">{children}</span>;
}

export function WeekLabels({ children }: { children: ReactNode }) {
  return (
    <ol aria-hidden="true" className="mt-1.5 flex gap-3">
      {children}
    </ol>
  );
}

export function WeekLabel({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <li className="flex-1 truncate text-center text-[11px] text-muted-foreground" title={title}>
      {children}
    </li>
  );
}

export function WeekCaption() {
  return (
    <p aria-hidden="true" className="mt-1 text-center text-[11px] text-muted-foreground">
      Week
    </p>
  );
}

export function NotTested() {
  return <span className="text-muted-foreground">Not tested yet</span>;
}

export function NoRecent() {
  return <span className="text-muted-foreground">—</span>;
}
