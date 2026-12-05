import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

export function AssignmentsLayout({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-8 py-6">{children}</main>;
}

export function LoadingPage({ children }: { children: ReactNode }) {
  return <main className="py-10">{children}</main>;
}

export function FailedPage({ children }: { children: ReactNode }) {
  return <main className="py-10 text-sm text-destructive">{children}</main>;
}

export function AssignmentSection({ title, children }: { children: ReactNode; title: ReactNode; }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function SlotHeader({ count, children }: { children: ReactNode; count: ReactNode; }) {
  return (
    <header className="flex items-baseline justify-between gap-3">
      {children}
      <span className="text-xs text-muted-foreground">{count}</span>
    </header>
  );
}

export function CountedSection({
  title,
  count,
  children,
}: {
  children: ReactNode;
  count: ReactNode;
  title: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <SlotHeader count={count}>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      </SlotHeader>
      {children}
    </section>
  );
}

export function Description({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-xs italic text-muted-foreground">{children}</p>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <span className="text-sm text-destructive">{children}</span>;
}

export function SuccessText({ children }: { children: ReactNode }) {
  return <span className="text-sm text-primary">{children}</span>;
}

export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export function ButtonRow({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-3">{children}</div>;
}

export function PickerRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function SlotList({ children }: { children: ReactNode }) {
  return <ul className="space-y-4">{children}</ul>;
}

export function SlotCard({ children }: { children: ReactNode }) {
  return <li className="border border-input bg-background p-4">{children}</li>;
}

export function SlotTitle({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}

export function SlotName({ children }: { children: ReactNode }) {
  return <p className="font-medium text-foreground">{children}</p>;
}

export function SlotCaption({ children }: { children: ReactNode }) {
  return <p className="text-xs uppercase tracking-wide text-muted-foreground">{children}</p>;
}

export function SlotCode({ children }: { children: ReactNode }) {
  return <p className="font-mono text-[11px] text-muted-foreground">{children}</p>;
}

export function InlineCode({ children }: { children: ReactNode }) {
  return (
    <span className="ml-2 font-mono normal-case tracking-normal text-[11px]">{children}</span>
  );
}

export function SlotRaters({ children, stacked }: { children: ReactNode; stacked?: boolean }) {
  return <div className={cn("mt-2", stacked && "space-y-2")}>{children}</div>;
}

export function SlotActions({ children, inline }: { children: ReactNode; inline?: boolean }) {
  return <div className={cn("mt-3", inline && "flex flex-wrap items-center gap-2")}>{children}</div>;
}
