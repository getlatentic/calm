import type { ReactNode } from "react";

import { Eyebrow } from "@/features/evaluation/components/Eyebrow";

export function PlanLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-5">{children}</div>;
}

export function PlanHeading({ title }: { title: string }) {
  return (
    <header>
      <Eyebrow size="small">Lesson plan</Eyebrow>
      <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground">
        What you planned to teach — the note is built from this.
      </p>
    </header>
  );
}

export function ObjectivesCard({ objectives }: { objectives: (string | null | undefined)[] }) {
  return (
    <section className="rounded-2xl border border-border bg-white p-5">
      <Eyebrow size="small" tone="primary">
        Lesson objectives
      </Eyebrow>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground">
        {objectives.map((text, index) => (
          <li key={index}>{text}</li>
        ))}
      </ul>
    </section>
  );
}

export function StepCard({
  kind,
  title,
  children,
}: {
  kind: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-border bg-white p-5">
      <Eyebrow size="small" tone="primary">
        {kind}
      </Eyebrow>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {children}
    </article>
  );
}

export function StepBlocks({ children }: { children: ReactNode }) {
  return <div className="mt-4 space-y-4">{children}</div>;
}
