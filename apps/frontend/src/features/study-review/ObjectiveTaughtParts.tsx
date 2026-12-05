import type { ReactNode } from "react";

export function TaughtLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-3 text-sm">{children}</div>;
}

export function CurriculumTarget({ text }: { text: string }) {
  return (
    <p className="text-muted-foreground">
      <span className="text-muted-foreground">Curriculum target:</span> {text}
    </p>
  );
}

export function TaughtStep({ children }: { children: ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}

export function StepSummary({ title, content }: { content?: string; title: string; }) {
  return (
    <p className="text-foreground">
      <span className="font-medium">{title}.</span> {content}
    </p>
  );
}

export function ActivityList({ children }: { children: ReactNode }) {
  return <ul className="list-disc pl-5 text-muted-foreground">{children}</ul>;
}

export function TeacherNote({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-1 border-l-2 border-border pl-3">
      <p className="text-xs text-muted-foreground">The teacher&apos;s note</p>
      {children}
    </div>
  );
}

export function QuestionList({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">The teacher&apos;s evaluation questions</p>
      <ol className="list-decimal pl-5">{children}</ol>
    </div>
  );
}
