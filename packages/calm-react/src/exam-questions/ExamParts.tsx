import type { ReactNode } from "react";

export function ObjectiveCard({ children }: { children: ReactNode }) {
  return (
    <article className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain border border-border bg-card p-5">
      {children}
    </article>
  );
}

export function ObjectiveHeader({ children }: { children: ReactNode }) {
  return <header className="flex items-baseline justify-between gap-4 border-b border-border pb-3">{children}</header>;
}

export function ObjectiveTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-semibold text-foreground">{children}</h2>;
}

export function ObjectiveCount({ children }: { children: ReactNode }) {
  return <span className="shrink-0 text-xs text-muted-foreground">{children}</span>;
}

export function QuestionList({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col divide-y divide-border">{children}</ol>;
}

export function QuestionItem({ children }: { children: ReactNode }) {
  return <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">{children}</li>;
}

export function QuestionRow({ children }: { children: ReactNode }) {
  return <div className="flex items-start gap-4">{children}</div>;
}

export function QuestionNumber({ children }: { children: ReactNode }) {
  return <span className="w-6 shrink-0 text-sm font-semibold text-muted-foreground">{children}</span>;
}

export function QuestionText({ children }: { children: ReactNode }) {
  return <div className="min-w-0 flex-1 text-base text-foreground">{children}</div>;
}

export function MarksTag({ children }: { children: ReactNode }) {
  return <span className="shrink-0 border border-input px-2 py-0.5 text-xs text-muted-foreground">{children}</span>;
}

export function AnswerDetails({ children }: { children: ReactNode }) {
  return (
    <details className="ml-10 text-sm">
      <summary className="cursor-pointer text-xs font-semibold text-muted-foreground hover:text-foreground">
        Answer and marking scheme
      </summary>
      <div className="mt-2 flex flex-col gap-3 border-l-2 border-border pl-4">{children}</div>
    </details>
  );
}

export function AnswerPart({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">{label}</p>
      {children}
    </div>
  );
}
