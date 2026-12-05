import type { ReactNode } from "react";

export function QuestionList({ children }: { children: ReactNode }) {
  return <ol className="space-y-3">{children}</ol>;
}

export function QuestionItem({ children }: { children: ReactNode }) {
  return <li className="space-y-1 border-t border-border pt-2 first:border-t-0 first:pt-0">{children}</li>;
}

export function QuestionHeader({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">{children}</div>;
}

export function QuestionNumber({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

export function ExpectedAnswer({ children }: { children: ReactNode }) {
  return <div className="text-xs text-muted-foreground">{children}</div>;
}

export function Working({ children }: { children: ReactNode }) {
  return <div className="rounded-md bg-muted p-2">{children}</div>;
}

export function Misconception({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function MutedNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function ObjectiveStack({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

export function ObjectiveSection({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <section className="space-y-3">
      <h3 className="font-medium text-foreground">{title}</h3>
      {children}
    </section>
  );
}
