import type { ReactNode } from "react";

export function Notice({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>;
}
