import type { ReactNode } from "react";

import { objectiveCount } from "../services/wording";
import { Eyebrow } from "./Eyebrow";

export function IntroLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-col gap-4 px-4 py-4 min-[1200px]:h-full min-[1200px]:overflow-hidden min-[1200px]:px-6">
      {children}
    </div>
  );
}

export function IntroCard({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-none border border-border bg-white p-6 min-[1200px]:flex-1 min-[1200px]:overflow-y-auto">
      {children}
    </section>
  );
}

export function StatusRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">{children}</div>
  );
}

export function StatusPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex rounded-none border border-border bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">
      {children}
    </span>
  );
}

export function IntroColumns({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-6 pt-6 min-[1200px]:[grid-template-columns:minmax(0,1fr)_22rem_18rem]">
      {children}
    </div>
  );
}

export function WelcomeColumn({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}

export function SideColumn({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-4 min-[1200px]:border-l min-[1200px]:border-border min-[1200px]:pl-6">
      {children}
    </div>
  );
}

export function WelcomeHeading({ name }: { name: string }) {
  return (
    <h1 className="text-3xl font-semibold leading-tight text-foreground">Welcome, {name}</h1>
  );
}

export function Headline({ children }: { children: ReactNode }) {
  return <p className="max-w-xl text-base leading-7 text-muted-foreground">{children}</p>;
}

export function Description({ children }: { children: ReactNode }) {
  return <p className="max-w-xl text-sm leading-6 text-muted-foreground">{children}</p>;
}

export function CriteriaBox({ criteria }: { criteria: string[] }) {
  return (
    <div className="space-y-3 rounded-none border border-border bg-muted px-4 py-4">
      <Eyebrow>You will rate</Eyebrow>
      <ul className="grid gap-2 text-sm text-foreground sm:grid-cols-2">
        {criteria.map((criterion) => (
          <li key={criterion} className="rounded-none border border-border bg-white px-3 py-2">
            {criterion}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ExtraSection({ children }: { children: ReactNode }) {
  return <div className="mt-6">{children}</div>;
}

export function IntroActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-2">{children}</div>;
}

export function LabelledBlock({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <div className="space-y-2">
      <Eyebrow>{label}</Eyebrow>
      {children}
    </div>
  );
}

export function FocusTitle({ children }: { children: ReactNode }) {
  return <p className="text-2xl font-semibold leading-snug text-foreground">{children}</p>;
}

export function FocusMeta({ children }: { children: ReactNode }) {
  return <p className="text-base text-muted-foreground">{children}</p>;
}

export function ObjectivesHeading({ count }: { count: number }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Eyebrow>Lesson objectives</Eyebrow>
      <p className="text-sm font-medium text-primary">
        {objectiveCount(count)} in scope
      </p>
    </div>
  );
}
