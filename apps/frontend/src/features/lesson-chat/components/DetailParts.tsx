import type { ReactNode } from "react";

/** The column one open material is shown in. */
export function DetailLayout({
  materialId,
  children,
}: {
  children: ReactNode;
  materialId: string;
}) {
  return (
    <div className="flex flex-col gap-4" data-material-open={materialId}>
      {children}
    </div>
  );
}

/** The material's name, which version is open, and what can be done with it. */
export function DetailHeader({
  title,
  position,
  children,
}: {
  children: ReactNode;
  position: string;
  title: string;
}) {
  return (
    <header className="flex flex-wrap items-center gap-2">
      <h2 className="mr-auto text-xl font-semibold text-foreground">{title}</h2>
      <span className="text-xs text-muted-foreground">{position}</span>
      {children}
    </header>
  );
}
