import type { ReactNode } from "react";

import { ChevronDownIcon } from "lucide-react";

import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";

const CHEVRON_CLASS: Record<"closed" | "open", string> = {
  open: "size-3.5 rotate-180 transition-transform",
  closed: "size-3.5 transition-transform",
};

export function Disclosure({
  open,
  onToggle,
  show,
  hide,
}: {
  hide: string;
  onToggle: () => void;
  open: boolean;
  show: string;
}) {
  const label = open ? hide : show;
  const chevronClass = CHEVRON_CLASS[open ? "open" : "closed"];
  return (
    <button
      aria-expanded={open}
      className="inline-flex items-center gap-1 self-start rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
      type="button"
      onClick={onToggle}
    >
      {label}
      <ChevronDownIcon aria-hidden="true" className={chevronClass} />
    </button>
  );
}

export function WorkCard({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-2.5 rounded-xl border bg-card px-3.5 py-3">{children}</section>;
}

export function WorkTitle({ title, children }: { children: ReactNode; title: string }) {
  return (
    <p className="flex items-center gap-2 text-sm">
      <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-primary" />
      <span className="font-medium">{title}</span>
      <span className="ml-auto text-xs text-muted-foreground">{children}</span>
    </p>
  );
}

const MIN_BAR_PERCENT = 4;

export function WorkProgressBar({
  title,
  done,
  total,
  share,
}: {
  done: number;
  share: number;
  title: string;
  total: number;
}) {
  const barStyle = { width: `${Math.max(share * 100, MIN_BAR_PERCENT)}%` };
  return (
    <div className="flex flex-col gap-1.5">
      <div
        aria-label={title}
        aria-valuemax={total}
        aria-valuemin={0}
        aria-valuenow={done}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
      >
        <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={barStyle} />
      </div>
      <p className="text-xs text-muted-foreground">
        {done} of {total} sections written
      </p>
    </div>
  );
}

export function WorkDetails({ children }: { children: ReactNode }) {
  return <div className="max-h-72 overflow-y-auto rounded-lg bg-muted/50 px-3 py-2 text-xs">{children}</div>;
}

export function FailureBox({ children }: { children: ReactNode }) {
  return <div className="relative rounded-lg border border-border/60 bg-muted/60 px-3 py-2.5 pr-10">{children}</div>;
}

export function FailureText({ children }: { children: ReactNode }) {
  return <p className="font-mono text-[12px]/[1.6] break-words text-foreground/75">{children}</p>;
}

export function FailureReference({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{children}</p>;
}

type NoticeTone = "accent" | "alert" | "muted";

const NOTICE_ICON: Record<NoticeTone, string> = {
  alert: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
  accent: "bg-accent text-accent-foreground",
};

export function NoticeLayout({
  part,
  role,
  children,
}: {
  children: ReactNode;
  part: string;
  role?: "alert" | "status";
}) {
  return (
    <div className="flex gap-3 rounded-xl border bg-card p-3.5 text-sm shadow-xs" data-chat={part} role={role}>
      {children}
    </div>
  );
}

export function NoticeIcon({ tone, children }: { children: ReactNode; tone: NoticeTone }) {
  return (
    <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full ${NOTICE_ICON[tone]}`}>
      {children}
    </span>
  );
}

export function NoticeBody({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">{children}</div>;
}

export function NoticeHeading({ title, note }: { note: string; title: string }) {
  return (
    <div>
      <p className="font-semibold">{title}</p>
      <p className="text-muted-foreground">{note}</p>
    </div>
  );
}

export function NoticeActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-4">{children}</div>;
}

export function HeldList({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-end gap-3" data-testid="chat-held">
      {children}
    </div>
  );
}

export function HeldItem({ children }: { children: ReactNode }) {
  return <div className="flex max-w-[80%] flex-col items-end gap-1">{children}</div>;
}

export function HeldCancelButton({ onCancel }: { onCancel: () => void }) {
  return (
    <button
      className="font-medium text-foreground/80 underline-offset-2 hover:underline"
      type="button"
      onClick={onCancel}
    >
      Cancel
    </button>
  );
}

export function MadeHeaderLayout({ children }: { children: ReactNode }) {
  return <header className="flex flex-col gap-3">{children}</header>;
}

export function MadeTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-2xl font-semibold text-foreground">{children}</h2>;
}

export function MadeToolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function MadeStatus({ children }: { children: ReactNode }) {
  return <p className="mr-auto text-xs text-muted-foreground">{children}</p>;
}

export function ThreadLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

export function DoneNote({ children }: { children: ReactNode }) {
  return <p className="flex items-center gap-1.5 text-xs text-muted-foreground">{children}</p>;
}

export function OfferAction({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}

export function MadeCard({
  testId,
  icon,
  name,
  status,
  children,
}: {
  children?: ReactNode;
  icon: ReactNode;
  name: string;
  status: string;
  testId: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3" data-testid={testId}>
      <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
        {icon}
      </span>
      <span className="flex-1">
        <span className="block font-medium">{name}</span>
        <span className="block text-xs text-muted-foreground">{status}</span>
      </span>
      {children}
    </div>
  );
}

export function SuggestionRow({ children }: { children: ReactNode }) {
  return (
    <div aria-label="Ask for a change" className="flex flex-wrap gap-1.5">
      {children}
    </div>
  );
}

export function MadePaneLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-5">{children}</div>;
}

export function EmptyPane({ title, description }: { description: string; title: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
