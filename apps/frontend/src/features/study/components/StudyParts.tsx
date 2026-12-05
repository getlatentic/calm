import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

export function PageBackground({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-background">{children}</div>;
}

export function MutedNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>;
}

export function LinkedCard({ children }: { children: ReactNode }) {
  return (
    <Card className="h-full transition-colors group-hover:border-primary" size="sm">
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const GRID_CLASS: Record<2 | 3, string> = {
  2: "grid gap-4 md:grid-cols-2",
  3: "grid gap-4 md:grid-cols-3",
};

export function CardGrid({ columns, children }: { children: ReactNode; columns: 2 | 3; }) {
  return <ul className={GRID_CLASS[columns]}>{children}</ul>;
}
