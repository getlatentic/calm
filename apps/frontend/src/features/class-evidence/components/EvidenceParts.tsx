import type { ReactNode } from "react";

import { CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Link } from "@/shared/router";

const ROW_CLASS = "flex items-center gap-4 border-t border-border px-4 py-3 first:border-t-0";

export function EvidenceLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-5">{children}</div>;
}

export function EvidenceHeader({ title, subtitle }: { title: ReactNode; subtitle: ReactNode }) {
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </header>
  );
}

export function BlockSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex flex-col gap-3">
      {children}
    </section>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3 border border-border bg-card p-4">{children}</div>;
}

export function Body({ children }: { children: ReactNode }) {
  return <p className="text-sm text-foreground">{children}</p>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function SmallMuted({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

export function ControlRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function ButtonGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {children}
    </div>
  );
}

export function RowList({ children }: { children: ReactNode }) {
  return <ul className="border border-border bg-card">{children}</ul>;
}

export function Row({ children }: { children: ReactNode }) {
  return <li className={ROW_CLASS}>{children}</li>;
}

export function LinkRow({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className={`${ROW_CLASS} hover:bg-muted`}>
        {children}
      </Link>
    </li>
  );
}

export function CardRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex items-center gap-4 border border-border bg-card px-4 py-3">
      {children}
    </section>
  );
}

export function RowText({ children }: { children: ReactNode }) {
  return <span className="flex min-w-0 flex-1 flex-col">{children}</span>;
}

export function RowTitle({ children }: { children: ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

export function RowLabel({ children }: { children: ReactNode }) {
  return <span className="text-sm text-foreground">{children}</span>;
}

export function RowDetail({ children }: { children: ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}

export function RowStatus({ children }: { children: ReactNode }) {
  return <span className="text-sm text-muted-foreground">{children}</span>;
}

export function Chevron() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="text-muted-foreground">
      <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function AgentHint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground/70">{children}</p>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm text-muted-foreground hover:text-foreground">
      {children}
    </Link>
  );
}

export function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="self-start text-xs text-muted-foreground underline hover:text-foreground">
      {children}
    </Link>
  );
}

export function Strong({ children }: { children: ReactNode }) {
  return <span className="font-semibold">{children}</span>;
}

export function ScoreLine({ score, band }: { score: ReactNode; band: ReactNode }) {
  return (
    <Body>
      <Strong>{score}</Strong>
      <span className="text-muted-foreground"> · {band}</span>
    </Body>
  );
}

const HEADING_CLASS = {
  small: "text-sm font-semibold text-foreground",
  normal: "text-base font-semibold text-foreground",
};

export function SectionHeading({ children, small }: { children: ReactNode; small?: boolean }) {
  const className = HEADING_CLASS[small ? "small" : "normal"];
  return <h2 className={className}>{children}</h2>;
}

export function AnswerList({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col gap-3">{children}</ol>;
}

export function AnswerCard({ children }: { children: ReactNode }) {
  return <li className="flex flex-col gap-2 border border-border bg-card px-4 py-3">{children}</li>;
}

export function Dim({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

export function MarksToggle({ summary, open }: { summary: string; open: boolean }) {
  const action = open ? "Hide" : "Show their marks";
  return (
    <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm text-foreground">
      <span className="flex-1">{summary}</span>
      <span className="text-xs text-muted-foreground underline">{action}</span>
    </CollapsibleTrigger>
  );
}

export function MarksList({ children }: { children: ReactNode }) {
  return <ul className="border-t border-border">{children}</ul>;
}

export function PairList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-2">{children}</ul>;
}

export function Pair({ children }: { children: ReactNode }) {
  return <li className="flex flex-wrap items-center gap-2">{children}</li>;
}

export function SmallMutedText({ children }: { children: ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}

export function UnderlinedLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="underline">
      {children}
    </Link>
  );
}
