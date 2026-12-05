import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

export function Panel({ as, children }: { as?: "article"; children: ReactNode }) {
  return (
    <Card as={as} className="[--card-spacing:--spacing(5)]">
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return <p className="font-medium text-foreground">{children}</p>;
}

export function PanelText({ children }: { children: ReactNode }) {
  return <p className="text-foreground">{children}</p>;
}

export function PanelNote({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-sm text-muted-foreground">{children}</p>;
}

export function PanelSpacedNote({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-sm text-muted-foreground">{children}</p>;
}

export function PanelActions({ children }: { children: ReactNode }) {
  return <div className="mt-4">{children}</div>;
}

export function SurveyHeading({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 font-semibold text-foreground">{children}</h3>;
}

export function AssessmentMain({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-[52rem] p-4 sm:p-6 md:p-8">{children}</main>;
}

export function SignedOutMain({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-[40rem] flex-col items-center justify-center gap-4 p-8 text-center">
      {children}
    </main>
  );
}

export function AssessmentHeader({ children }: { children: ReactNode }) {
  return <header className="mb-6">{children}</header>;
}

export function AssessmentEyebrow({ children }: { children: ReactNode }) {
  return <p className="text-sm tracking-wide text-primary uppercase">{children}</p>;
}

export function AssessmentSection({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-6">{children}</section>;
}

export function SurveyStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

export function PrimaryNote({ children }: { children: ReactNode }) {
  return <p className="text-primary">{children}</p>;
}
