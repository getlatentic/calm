import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

const FIGURES = [
  { value: "6", label: "lessons taught" },
  { value: "9", label: "learners" },
  { value: "4", label: "expert raters" },
  { value: "1,212", label: "expert ratings" },
];

function FigureList({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">{children}</dl>;
}

function FigureCard({ children }: { children: ReactNode }) {
  return (
    <Card className="shadow-(--shadow) [--card-spacing:--spacing(5)]">
      <CardContent className="flex flex-col-reverse">{children}</CardContent>
    </Card>
  );
}

function FigureLabel({ children }: { children: ReactNode }) {
  return <dt className="mt-1 text-sm text-muted-foreground">{children}</dt>;
}

function FigureValue({ children }: { children: ReactNode }) {
  return (
    <dd className="font-serif text-[40px] leading-none font-semibold tracking-[-0.015em] text-foreground">
      {children}
    </dd>
  );
}

export function StudyFigures() {
  return (
    <FigureList>
      {FIGURES.map((figure) => (
        <FigureCard key={figure.label}>
          <FigureLabel>{figure.label}</FigureLabel>
          <FigureValue>{figure.value}</FigureValue>
        </FigureCard>
      ))}
    </FigureList>
  );
}
